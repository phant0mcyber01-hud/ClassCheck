import { useCallback, useEffect, useState } from "react";
import { motion } from "framer-motion";
import {
  AlertCircle,
  Camera,
  CheckCircle2,
  Clock,
  Loader2,
  LogIn,
  LogOut,
  MapPin,
  RefreshCw,
  ScanFace,
  ShieldCheck,
  WifiOff,
  XCircle,
} from "lucide-react";
import { useAuth } from "../auth";
import { FaceScannerModal, type FaceScanResult } from "../components/FaceScannerModal";
import { PageTransition } from "../components/ui";
import {
  fetchFaceProfileStatus,
  registerFaceProfile,
  resetUserFaceProfile,
  verifyFaceAndCheckIn,
  verifyFaceOnly,
} from "../faceAuth";
import { evaluateGeofence, isValidPolygon } from "../geo";
import { supabase } from "../supabase";
import { detectPlatform, logTelemetry } from "../telemetry";
import type { EventType, FaceProfile } from "../types";
import { detectIosInAppBrowser, formatTime, humanError } from "../utils";

interface TodayState {
  last_event: EventType | null;
  last_timestamp: string | null;
  first_in: string | null;
}

interface GpsFix {
  lat: number;
  lng: number;
  accuracy: number;
}

type ScannerTask =
  | { kind: "register" }
  | { kind: "verify_only" }
  | { kind: "checkin"; eventType: EventType };

function getOnePosition(timeoutMs: number): Promise<GeolocationPosition> {
  return new Promise((resolve, reject) => {
    navigator.geolocation.getCurrentPosition(resolve, reject, {
      enableHighAccuracy: true,
      timeout: timeoutMs,
      maximumAge: 0,
    });
  });
}

/** До 3 замеров GPS за ~4.5 сек, выбираем замер с лучшей точностью */
async function measureBestGps(): Promise<GpsFix> {
  if (!navigator.geolocation) {
    throw new Error("Геолокация не поддерживается браузером");
  }
  const fixes: GpsFix[] = [];
  const deadline = Date.now() + 4500;
  let lastErr: GeolocationPositionError | null = null;

  for (let i = 0; i < 3 && Date.now() < deadline; i++) {
    const remaining = Math.max(1500, deadline - Date.now());
    try {
      const pos = await getOnePosition(remaining);
      fixes.push({
        lat: pos.coords.latitude,
        lng: pos.coords.longitude,
        accuracy: pos.coords.accuracy,
      });
      if (pos.coords.accuracy <= 25 && fixes.length >= 2) break;
    } catch (e) {
      lastErr = e as GeolocationPositionError;
      if (lastErr.code === 1) {
        throw new Error("Нет разрешения на геолокацию. Разрешите доступ к GPS в настройках браузера");
      }
      break;
    }
    if (i < 2) await new Promise((r) => setTimeout(r, 600));
  }

  if (fixes.length === 0) {
    if (lastErr?.code === 2) {
      throw new Error("Не удалось определить координаты. Проверьте, включён ли GPS на смартфоне");
    }
    throw new Error("Таймаут определения местоположения. Подойдите к окну и повторите");
  }

  fixes.sort((a, b) => a.accuracy - b.accuracy);
  return fixes[0];
}

function translateRpcError(msg: string): string {
  if (msg.includes("MOCK_LOCATION")) return "Обнаружена подмена GPS. Отметка заблокирована";
  if (msg.includes("OUT_OF_ZONE")) {
    const d = /OUT_OF_ZONE:(\d+)/.exec(msg)?.[1];
    return `Вы вне территории школы${d ? ` (дистанция ${d} м)` : ""}`;
  }
  if (msg.includes("ALREADY_CHECKED_IN")) return "Приход уже отмечен";
  if (msg.includes("NOT_CHECKED_IN")) return "Сначала отметьте приход";
  if (msg.includes("FACE_PROFILE_BOUND")) {
    return "К аккаунту привязано лицо в базе: отметка возможна только через камеру";
  }
  if (msg.includes("BIOMETRIC_DEVICE_BOUND")) {
    return "К аккаунту привязан телефон: отметка возможна только с подтверждением личности";
  }
  if (msg.includes("USER_INACTIVE")) return "Учётная запись деактивирована";
  if (msg.includes("SCHOOL_NOT_SET")) return "Учётная запись не привязана к школе";
  if (msg.includes("INVALID_COORDS")) return "Некорректные координаты. Повторите замер";
  return humanError(msg);
}

export default function CheckInPage() {
  const { profile, school } = useAuth();
  const s = school!;
  const tz = s.timezone;
  const platform = detectPlatform();
  const iosInApp = detectIosInAppBrowser();
  const isAdminOrDev = profile!.role === "admin" || profile!.role === "developer";

  const [today, setToday] = useState<TodayState | null>(null);
  const [loadingToday, setLoadingToday] = useState(true);

  const [locating, setLocating] = useState(false);
  const [fix, setFix] = useState<GpsFix | null>(null);
  const [distance, setDistance] = useState<number | null>(null);
  const [locationError, setLocationError] = useState<string | null>(null);

  const [faceProfile, setFaceProfile] = useState<FaceProfile | null>(null);
  const [loadingFace, setLoadingFace] = useState(true);
  const [faceLoadError, setFaceLoadError] = useState<string | null>(null);
  const [resettingFace, setResettingFace] = useState(false);

  const [scannerTask, setScannerTask] = useState<ScannerTask | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [actionSuccess, setActionSuccess] = useState<string | null>(null);
  const [online, setOnline] = useState(() => (typeof navigator !== "undefined" ? navigator.onLine : true));

  useEffect(() => {
    const onOnline = () => setOnline(true);
    const onOffline = () => setOnline(false);
    window.addEventListener("online", onOnline);
    window.addEventListener("offline", onOffline);
    return () => {
      window.removeEventListener("online", onOnline);
      window.removeEventListener("offline", onOffline);
    };
  }, []);

  const loadToday = useCallback(async () => {
    setLoadingToday(true);
    const { data, error } = await supabase.rpc("get_my_today");
    if (!error) {
      const rows = (data ?? []) as TodayState[];
      setToday(rows[0] ?? { last_event: null, last_timestamp: null, first_in: null });
    }
    setLoadingToday(false);
  }, []);

  const refreshLocation = useCallback(async () => {
    setLocating(true);
    setLocationError(null);
    try {
      const measured = await measureBestGps();
      const geo = evaluateGeofence(measured.lat, measured.lng, s);
      const dist = geo.distanceMeters;
      setFix(measured);
      setDistance(dist);
      void logTelemetry({
        level: "info",
        eventName: "gps.fix",
        message: `GPS: дистанция ${Math.round(dist)} м (±${Math.round(measured.accuracy)} м)`,
        route: "/checkin",
        metadata: {
          distance_m: Math.round(dist),
          accuracy_m: Math.round(measured.accuracy),
          in_zone: geo.inZone,
          zone_mode: geo.mode,
        },
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      setFix(null);
      setDistance(null);
      setLocationError(msg);
      void logTelemetry({
        level: "warn",
        eventName: "gps.error",
        message: msg,
        route: "/checkin",
      });
    } finally {
      setLocating(false);
    }
  }, [s]);

  const loadFaceProfile = useCallback(async () => {
    setLoadingFace(true);
    setFaceLoadError(null);
    try {
      const fp = await fetchFaceProfileStatus();
      setFaceProfile(fp);
    } catch (err) {
      setFaceLoadError(humanError(err));
      setFaceProfile(null);
    } finally {
      setLoadingFace(false);
    }
  }, []);

  useEffect(() => {
    loadToday();
    refreshLocation();
    loadFaceProfile();
  }, [loadToday, refreshLocation, loadFaceProfile]);

  const hasPolygon = isValidPolygon(s.geofence_polygon);
  const inZone = distance !== null && (hasPolygon ? distance <= 0 : distance <= s.radius_meters);
  const isInside = today?.last_event === "check_in";
  const busy = resettingFace || scannerTask !== null;
  const canAct = online && inZone && !locating && !busy && !loadingToday && !loadingFace;

  function openMarkScanner(eventType: EventType) {
    setActionError(null);
    setActionSuccess(null);
    if (!navigator.onLine) {
      setActionError("Отметка невозможна: отсутствует подключение к сети");
      return;
    }
    if (!faceProfile) {
      setActionError("Сначала зарегистрируйте лицо в базе (нажмите «Зарегистрировать лицо (камера)» выше)");
      return;
    }
    setScannerTask({ kind: "checkin", eventType });
  }

  async function handleResetFace() {
    if (!isAdminOrDev) return;
    setActionError(null);
    setActionSuccess(null);
    setResettingFace(true);
    try {
      await resetUserFaceProfile();
      setFaceProfile(null);
      setActionSuccess("Эталон лица удалён из базы данных");
      void logTelemetry({
        level: "info",
        eventName: "face.reset_ok",
        message: "Удалён профиль лица из БД",
        route: "/checkin",
        metadata: { platform },
      });
    } catch (err) {
      setActionError(err instanceof Error ? err.message : String(err));
    } finally {
      setResettingFace(false);
    }
  }

  async function handleFaceCaptured(result: FaceScanResult) {
    const task = scannerTask;
    if (!task) return;

    if (task.kind === "register") {
      const saved = await registerFaceProfile(result.descriptor);
      setFaceProfile(saved);
      setFaceLoadError(null);
      setScannerTask(null);
      setActionError(null);
      setActionSuccess("Эталон лица сохранён в базе данных школы");
      void logTelemetry({
        level: "info",
        eventName: "face.register_ok",
        message: "Регистрация лица через камеру успешна",
        route: "/checkin",
        metadata: { platform },
      });
      return;
    }

    if (task.kind === "verify_only") {
      const res = await verifyFaceOnly(result.descriptor, result.descriptor2);
      setScannerTask(null);
      setActionError(null);
      setActionSuccess(`Лицо подтверждено сервером (сходство ${res.similarity}%)`);
      void logTelemetry({
        level: "info",
        eventName: "face.verify_ok",
        message: `Проверка лица по камере: сходство ${res.similarity}%`,
        route: "/checkin",
        metadata: { platform, similarity: res.similarity },
      });
      return;
    }

    // task.kind === "checkin"
    const freshFix = await measureBestGps();
    const geo = evaluateGeofence(freshFix.lat, freshFix.lng, s);
    const dist = geo.distanceMeters;
    setFix(freshFix);
    setDistance(dist);

    if (!geo.inZone) {
      throw new Error(
        geo.mode === "polygon"
          ? `Вы вне контура школы (дистанция ${Math.round(dist)} м)`
          : `Вы вне территории школы (дистанция ${Math.round(dist)} м)`,
      );
    }

    if (!result.descriptor2) {
      throw new Error("Не удалось получить два живых кадра с камеры. Повторите попытку");
    }

    try {
      const res = await verifyFaceAndCheckIn({
        eventType: task.eventType,
        lat: freshFix.lat,
        lng: freshFix.lng,
        descriptor: result.descriptor,
        descriptor2: result.descriptor2,
      });

      setScannerTask(null);
      await loadToday();
      navigator.vibrate?.(15);
      const okText = task.eventType === "check_in" ? "Приход на работу зафиксирован" : "Уход с работы зафиксирован";
      setActionError(null);
      setActionSuccess(`${okText} • лицо подтверждено (${res.similarity}%)`);
      void logTelemetry({
        level: "info",
        eventName: task.eventType === "check_in" ? "attendance.checkin_ok" : "attendance.checkout_ok",
        message: `${okText} (сходство ${res.similarity}%)`,
        route: "/checkin",
        metadata: {
          distance_m: Math.round(dist),
          accuracy_m: Math.round(freshFix.accuracy),
          platform,
          similarity: res.similarity,
        },
      });
    } catch (err) {
      const rawMsg = err instanceof Error ? err.message : String(err);
      const friendly = translateRpcError(rawMsg);
      void logTelemetry({
        level: "warn",
        eventName: "attendance.mark_error",
        message: friendly,
        route: "/checkin",
        metadata: { eventType: task.eventType, platform },
      });
      throw new Error(friendly);
    }
  }

  return (
    <PageTransition>
      <div className="page-header">
        <div>
          <h1>Отметка посещаемости</h1>
          <div className="muted small mt-0.5">
            {s.name} •{" "}
            {hasPolygon
              ? `контур территории (${s.geofence_polygon!.length} точек)`
              : `радиус геозоны ${s.radius_meters} м`}
          </div>
        </div>
        <button
          type="button"
          onClick={() => {
            loadToday();
            refreshLocation();
            loadFaceProfile();
          }}
          disabled={locating || busy}
        >
          <RefreshCw className={locating ? "h-4 w-4 animate-spin" : "h-4 w-4"} />
          Обновить GPS
        </button>
      </div>

      <div className="mx-auto max-w-xl space-y-4">
        {!online && (
          <div className="error flex items-center gap-2.5">
            <WifiOff className="h-5 w-5 shrink-0" />
            <span>Отметка невозможна: отсутствует подключение к сети</span>
          </div>
        )}

        {iosInApp && (
          <div className="rounded-lg border border-amber-300 bg-amber-50 p-3.5 text-xs text-amber-950 dark:border-amber-800/70 dark:bg-amber-950/40 dark:text-amber-100">
            <div className="font-semibold">Вы открыли страницу внутри {iosInApp}</div>
            <p className="mt-1 opacity-90">
              На iPhone камера и GPS стабильно работают в <strong>Safari</strong>.
              Нажмите значок браузера в углу экрана или скопируйте ссылку и откройте её в Safari.
            </p>
          </div>
        )}

        {/* Распознавание лица по камере */}
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-blue-200/90 bg-blue-50/80 p-3.5 dark:border-blue-900/70 dark:bg-blue-950/35">
          <div className="flex min-w-0 flex-1 items-center gap-2.5">
            <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-blue-600 text-white shadow-sm">
              <ScanFace className="h-4 w-4" />
            </span>
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2 text-xs font-bold text-slate-900 dark:text-white">
                <span>{platform} • Сверка лица по камере</span>
                {faceProfile && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-blue-600/15 px-2 py-0.5 text-[10px] font-semibold text-blue-700 dark:bg-blue-500/20 dark:text-blue-300">
                    <ShieldCheck className="h-3 w-3" />
                    Лицо в БД
                  </span>
                )}
              </div>
              <div className="mt-0.5 text-[11px] text-slate-600 dark:text-slate-300">
                {loadingFace
                  ? "Проверка профиля лица в базе данных…"
                  : faceLoadError
                    ? `Ошибка проверки профиля: ${faceLoadError}`
                    : faceProfile
                      ? `Эталон лица сохранён в базе (${faceProfile.device_label})`
                      : "Лицо ещё не добавлено — включите камеру, чтобы сохранить эталон в базе"}
              </div>
            </div>
          </div>
          <div className="flex w-full flex-wrap items-center gap-2 sm:w-auto">
            <button
              type="button"
              className="sm flex-1 border-blue-300 bg-white text-blue-700 hover:bg-blue-50 sm:flex-none dark:border-blue-800 dark:bg-slate-900 dark:text-blue-300 dark:hover:bg-blue-950/60"
              disabled={loadingFace || busy}
              onClick={() => {
                setActionError(null);
                setActionSuccess(null);
                setScannerTask(faceProfile ? { kind: "verify_only" } : { kind: "register" });
              }}
            >
              {loadingFace ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Camera className="h-3.5 w-3.5" />}
              {faceProfile ? "Проверить лицо (камера)" : "Зарегистрировать лицо (камера)"}
            </button>
            {faceProfile && isAdminOrDev && (
              <button
                type="button"
                className="sm text-slate-600 hover:text-rose-600 dark:text-slate-300"
                disabled={busy}
                onClick={handleResetFace}
                title="Удалить эталон лица из базы данных"
              >
                {resettingFace ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <XCircle className="h-3.5 w-3.5" />}
                Сбросить лицо
              </button>
            )}
            {faceProfile && !isAdminOrDev && (
              <span className="text-[11px] text-slate-500 dark:text-slate-400">
                Для обновления лица обратитесь к завучу
              </span>
            )}
          </div>
        </div>

        {actionError && (
          <div role="alert" className="error flex items-start gap-2">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{actionError}</span>
          </div>
        )}

        {actionSuccess && (
          <div role="status" className="success flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4 shrink-0" />
            <span>{actionSuccess}</span>
          </div>
        )}

        {/* Статус геозоны */}
        <motion.div
          initial={{ opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          className={`card relative overflow-hidden border-2 ${
            locating && !fix
              ? "border-slate-200 dark:border-slate-800"
              : locationError
                ? "border-rose-300 bg-rose-50/70 dark:border-rose-900 dark:bg-rose-950/30"
                : inZone
                  ? "border-emerald-300 bg-emerald-50/70 dark:border-emerald-900 dark:bg-emerald-950/30"
                  : "border-rose-300 bg-rose-50/70 dark:border-rose-900 dark:bg-rose-950/30"
          }`}
        >
          <div className="flex items-start gap-3">
            <span
              className={`mt-0.5 inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${
                locating && !fix
                  ? "bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300"
                  : inZone
                    ? "bg-emerald-600 text-white"
                    : "bg-rose-600 text-white"
              }`}
            >
              {locating && !fix ? (
                <Loader2 className="h-5 w-5 animate-spin" />
              ) : inZone ? (
                <CheckCircle2 className="h-5 w-5" />
              ) : (
                <XCircle className="h-5 w-5" />
              )}
            </span>
            <div className="min-w-0 flex-1">
              <div className="text-sm font-bold text-slate-900 dark:text-white">
                {locating && !fix
                  ? "Определяем местоположение…"
                  : locationError
                    ? locationError
                    : distance !== null
                      ? inZone
                        ? hasPolygon
                          ? "Вы находитесь на территории школы (внутри контура)"
                          : `Вы находитесь в школе (дистанция ${Math.round(distance)} м)`
                        : hasPolygon
                          ? `Вы вне контура школы (дистанция ${Math.round(distance)} м)`
                          : `Вы вне территории школы (дистанция ${Math.round(distance)} м)`
                      : "Координаты ещё не получены"}
              </div>
              {fix && (
                <div className="muted mt-1 flex items-center gap-1.5 text-xs">
                  <MapPin className="h-3.5 w-3.5" />
                  <span>
                    {hasPolygon
                      ? `Точность GPS: ±${Math.round(fix.accuracy)} м • режим полигона`
                      : `Точность GPS: ±${Math.round(fix.accuracy)} м (допустимый радиус: ${s.radius_meters} м)`}
                  </span>
                </div>
              )}
            </div>
          </div>
        </motion.div>

        {/* Статус смены сегодня */}
        <div className="card">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-white">
              <Clock className="h-4 w-4 text-blue-600 dark:text-blue-400" />
              <span>Состояние на сегодня</span>
            </div>
            {today?.last_event && (
              <span className={`badge ${isInside ? "ok" : "neutral"}`}>
                {isInside ? "В школе" : "Смена завершена"}
              </span>
            )}
          </div>
          <div className="mt-2 text-sm text-slate-600 dark:text-slate-300">
            {loadingToday
              ? "Загрузка статуса…"
              : !today?.last_event
                ? "Отметок за сегодня пока нет."
                : isInside
                  ? `На работе с ${formatTime(today.first_in ?? today.last_timestamp, tz)} (${tz})`
                  : `Приход: ${formatTime(today.first_in, tz)} • Уход: ${formatTime(today.last_timestamp, tz)}`}
          </div>
        </div>

        {/* Кнопки отметки с проверкой лица */}
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <button
            type="button"
            disabled={!canAct || isInside}
            onClick={() => openMarkScanner("check_in")}
            className="primary h-14 rounded-xl text-base font-semibold"
          >
            <LogIn className="h-5 w-5" />
            Пришел на работу
          </button>

          <button
            type="button"
            disabled={!canAct || !isInside}
            onClick={() => openMarkScanner("check_out")}
            className="h-14 rounded-xl border-2 border-slate-300 bg-white text-base font-semibold text-slate-800 hover:bg-slate-50 dark:border-slate-700 dark:bg-[#0b1428] dark:text-white dark:hover:bg-[#111d38]"
          >
            <LogOut className="h-5 w-5" />
            Ушел с работы
          </button>
        </div>

        <div className="flex items-start gap-2.5 rounded-xl border border-slate-200/80 bg-white/70 p-3.5 text-xs text-slate-500 dark:border-slate-800 dark:bg-slate-900/60 dark:text-slate-400">
          <div className="mt-0.5 flex shrink-0 items-center gap-1 text-blue-600 dark:text-blue-400">
            <ScanFace className="h-4 w-4" />
            <ShieldCheck className="h-4 w-4" />
          </div>
          <span>
            При отметке включается фронтальная камера устройства: сервер сравнивает живые кадры с математическим
            эталоном лица сотрудника в базе данных школы и проверяет GPS-геозону. Работает на iPhone (Safari),
            Android (Chrome) и ПК без настройки iCloud Passkey.
          </span>
        </div>
      </div>

      {scannerTask && (
        <FaceScannerModal
          mode={scannerTask.kind === "register" ? "register" : "verify"}
          title={
            scannerTask.kind === "register"
              ? "Регистрация лица в базе"
              : scannerTask.kind === "verify_only"
                ? "Проверка лица по камере"
                : scannerTask.eventType === "check_in"
                  ? "Приход — сканирование лица"
                  : "Уход — сканирование лица"
          }
          subtitle={
            scannerTask.kind === "register"
              ? "Посмотрите прямо в камеру: мы сделаем 3 кадра и сохраним математический эталон лица"
              : "Посмотрите прямо в камеру — сервер сверит ваше лицо с эталоном из базы данных"
          }
          onCancel={() => setScannerTask(null)}
          onCaptured={handleFaceCaptured}
        />
      )}
    </PageTransition>
  );
}
