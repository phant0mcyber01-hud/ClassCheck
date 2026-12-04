import { useCallback, useEffect, useState } from "react";
import { motion } from "framer-motion";
import {
  AlertCircle,
  CheckCircle2,
  Clock,
  Fingerprint,
  KeyRound,
  Loader2,
  LogIn,
  LogOut,
  MapPin,
  RefreshCw,
  ShieldCheck,
  Smartphone,
  WifiOff,
  XCircle,
} from "lucide-react";
import { useAuth } from "../auth";
import { PageTransition } from "../components/ui";
import { evaluateGeofence, isValidPolygon } from "../geo";
import { supabase } from "../supabase";
import { detectPlatform, logTelemetry } from "../telemetry";
import type { EventType } from "../types";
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

function toBase64Url(buf: ArrayBuffer): string {
  const bytes = new Uint8Array(buf);
  let bin = "";
  for (const b of bytes) bin += String.fromCharCode(b);
  return btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function fromBase64Url(s: string): ArrayBuffer {
  const pad = s.length % 4 === 0 ? "" : "=".repeat(4 - (s.length % 4));
  const bin = atob(s.replace(/-/g, "+").replace(/_/g, "/") + pad);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return bytes.buffer;
}

function getOnePosition(timeoutMs: number): Promise<GeolocationPosition> {
  return new Promise((resolve, reject) => {
    navigator.geolocation.getCurrentPosition(resolve, reject, {
      enableHighAccuracy: true,
      timeout: timeoutMs,
      maximumAge: 0,
    });
  });
}

async function measureBestGps(): Promise<GpsFix> {
  if (!navigator.geolocation) {
    throw new Error("Браузер не поддерживает определение геолокации");
  }
  if (!window.isSecureContext && window.location.hostname !== "localhost" && window.location.hostname !== "127.0.0.1") {
    throw new Error("Для работы GPS и Face ID сайт должен открываться по защищённому соединению HTTPS");
  }

  const fixes: GpsFix[] = [];
  const deadline = Date.now() + 4500;
  let lastErr: GeolocationPositionError | null = null;

  while (fixes.length < 3 && Date.now() < deadline) {
    const remaining = Math.max(1500, deadline - Date.now());
    try {
      const pos = await getOnePosition(remaining);
      fixes.push({
        lat: pos.coords.latitude,
        lng: pos.coords.longitude,
        accuracy: pos.coords.accuracy,
      });
    } catch (e) {
      const geoErr = e as GeolocationPositionError;
      lastErr = geoErr;
      if (geoErr?.code === 1) {
        throw new Error("Нет разрешения на геолокацию. Разрешите доступ к GPS в настройках браузера");
      }
      if (fixes.length > 0) break;
    }
    if (fixes.length < 3 && Date.now() + 400 < deadline) {
      await new Promise((r) => setTimeout(r, 450));
    }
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

async function verifyPlatformBiometric(userId: string, email: string | null, fullName: string): Promise<void> {
  if (
    typeof window === "undefined" ||
    !("PublicKeyCredential" in window) ||
    typeof PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable !== "function"
  ) {
    throw new Error("Биометрия (WebAuthn) не поддерживается этим браузером. Используйте Safari на iPhone или Chrome на Android");
  }

  const available = await PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable();
  if (!available) {
    throw new Error(
      "На этом устройстве не настроена биометрия (Face ID / Touch ID / отпечаток) или код-пароль экрана. Включите защиту экрана в настройках телефона",
    );
  }

  const credStorageKey = `classcheck_bio_cred_${userId}`;
  const challenge = crypto.getRandomValues(new Uint8Array(32));
  const rpId = window.location.hostname;

  const enroll = async () => {
    const userBytes = new TextEncoder().encode(userId);
    const cred = (await navigator.credentials.create({
      publicKey: {
        challenge,
        rp: { name: "Школьный Табель", id: rpId },
        user: {
          id: userBytes,
          name: email ?? userId,
          displayName: fullName,
        },
        pubKeyCredParams: [
          { alg: -7, type: "public-key" },
          { alg: -257, type: "public-key" },
        ],
        authenticatorSelection: {
          authenticatorAttachment: "platform",
          userVerification: "required",
          residentKey: "preferred",
        },
        timeout: 60000,
      },
    })) as PublicKeyCredential | null;

    if (!cred) throw new Error("Биометрическая проверка не пройдена");
    localStorage.setItem(credStorageKey, toBase64Url(cred.rawId));
  };

  const existingId = localStorage.getItem(credStorageKey);
  try {
    if (!existingId) {
      await enroll();
      return;
    }

    const assertion = await navigator.credentials.get({
      publicKey: {
        challenge,
        rpId,
        allowCredentials: [
          {
            id: fromBase64Url(existingId),
            type: "public-key",
            transports: ["internal"],
          },
        ],
        userVerification: "required",
        timeout: 60000,
      },
    });
    if (!assertion) throw new Error("Биометрическая проверка не пройдена");
  } catch (err) {
    const domErr = err as DOMException;
    if (domErr?.name === "InvalidStateError" || domErr?.name === "NotFoundError") {
      localStorage.removeItem(credStorageKey);
      await enroll();
      return;
    }
    if (domErr?.name === "NotSupportedError" || domErr?.name === "SecurityError") {
      throw new Error(
        "Face ID / биометрия недоступна в этом режиме браузера. Закройте приватный режим и откройте сайт по HTTPS в Safari или Chrome",
      );
    }
    if (domErr?.name === "ConstraintError") {
      throw new Error("Включите Face ID / отпечаток или код-пароль экрана в настройках телефона");
    }
    if (domErr?.name === "NotAllowedError" || domErr?.name === "AbortError") {
      throw new Error(
        existingId
          ? "Проверка отменена или ключ Face ID / отпечатка устарел. Если вы меняли настройки устройства, нажмите «Отвязать устройство» и привяжите заново"
          : "Проверка Face ID / отпечатка или код-пароля отменена",
      );
    }
    throw new Error(domErr?.message || "Не удалось выполнить биометрическую проверку");
  }
}

function authMethodLabel(platform: ReturnType<typeof detectPlatform>): string {
  if (platform === "iPhone (iOS)" || platform === "iPad (iOS)") {
    return "Face ID / Touch ID / Код-пароль";
  }
  if (platform === "Android") {
    return "Отпечаток / Лицо / Пароль";
  }
  return "Windows Hello / Touch ID / PIN";
}

function translateRpcError(msg: string): string {
  if (msg.includes("MOCK_LOCATION")) return "Обнаружена подмена GPS. Отметка заблокирована";
  if (msg.includes("OUT_OF_ZONE")) {
    const d = /OUT_OF_ZONE:(\d+)/.exec(msg)?.[1];
    return `Вы вне территории школы${d ? ` (дистанция ${d} м)` : ""}`;
  }
  if (msg.includes("ALREADY_CHECKED_IN")) return "Приход уже отмечен";
  if (msg.includes("NOT_CHECKED_IN")) return "Сначала отметьте приход";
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
  const authMethod = authMethodLabel(platform);
  const credStorageKey = `classcheck_bio_cred_${profile!.id}`;

  const [today, setToday] = useState<TodayState | null>(null);
  const [loadingToday, setLoadingToday] = useState(true);

  const [locating, setLocating] = useState(false);
  const [fix, setFix] = useState<GpsFix | null>(null);
  const [distance, setDistance] = useState<number | null>(null);
  const [locationError, setLocationError] = useState<string | null>(null);

  const [bioBound, setBioBound] = useState(() =>
    typeof window !== "undefined" ? Boolean(localStorage.getItem(credStorageKey)) : false,
  );
  const [testingBio, setTestingBio] = useState(false);

  useEffect(() => {
    setBioBound(Boolean(localStorage.getItem(credStorageKey)));
  }, [credStorageKey]);

  const [submitting, setSubmitting] = useState(false);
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

  useEffect(() => {
    loadToday();
    refreshLocation();
  }, [loadToday, refreshLocation]);

  const hasPolygon = isValidPolygon(s.geofence_polygon);
  const inZone = distance !== null && (hasPolygon ? distance <= 0 : distance <= s.radius_meters);
  const isInside = today?.last_event === "check_in";
  const canAct = online && inZone && !locating && !submitting && !testingBio && !loadingToday;

  async function handleTestBiometric() {
    setActionError(null);
    setActionSuccess(null);
    setTestingBio(true);
    try {
      await verifyPlatformBiometric(profile!.id, profile!.email, profile!.full_name);
      setBioBound(Boolean(localStorage.getItem(credStorageKey)));
      setActionSuccess(`${authMethod} подтверждены и привязаны к этому устройству`);
      void logTelemetry({
        level: "info",
        eventName: "bio.test_ok",
        message: `Привязка/проверка биометрии: ${authMethod}`,
        route: "/checkin",
        metadata: { platform, authMethod },
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      setActionError(msg);
      void logTelemetry({
        level: "warn",
        eventName: "bio.test_error",
        message: msg,
        route: "/checkin",
        metadata: { platform, authMethod },
      });
    } finally {
      setTestingBio(false);
    }
  }

  function handleUnlinkBiometric() {
    setActionError(null);
    setActionSuccess(null);
    localStorage.removeItem(credStorageKey);
    setBioBound(false);
    setActionSuccess("Привязка Face ID / отпечатка на этом устройстве удалена");
    void logTelemetry({
      level: "info",
      eventName: "bio.unlinked",
      message: "Удалена привязка биометрии устройства",
      route: "/checkin",
      metadata: { platform },
    });
  }

  async function handleMark(eventType: EventType) {
    setActionError(null);
    setActionSuccess(null);
    if (!navigator.onLine) {
      setActionError("Отметка невозможна: отсутствует подключение к сети");
      return;
    }

    setSubmitting(true);
    try {
      // 1. Свежий замер GPS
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

      // 2. Проверка Face ID / Touch ID / отпечатка / код-пароля
      try {
        await verifyPlatformBiometric(profile!.id, profile!.email, profile!.full_name);
        setBioBound(Boolean(localStorage.getItem(credStorageKey)));
      } catch (bioErr) {
        const bioMsg = bioErr instanceof Error ? bioErr.message : String(bioErr);
        void logTelemetry({
          level: "warn",
          eventName: "bio.verify_error",
          message: bioMsg,
          route: "/checkin",
          metadata: { platform, eventType },
        });
        throw bioErr;
      }

      // 3. Отправка на сервер, время формируется на сервере
      const { error } = await supabase.rpc("register_attendance", {
        p_event_type: eventType,
        p_lat: freshFix.lat,
        p_lng: freshFix.lng,
        p_is_mocked: false,
      });
      if (error) throw new Error(translateRpcError(error.message));

      await loadToday();
      navigator.vibrate?.(15);
      const okText = eventType === "check_in" ? "Приход на работу зафиксирован" : "Уход с работы зафиксирован";
      setActionSuccess(okText);
      void logTelemetry({
        level: "info",
        eventName: eventType === "check_in" ? "attendance.checkin_ok" : "attendance.checkout_ok",
        message: okText,
        route: "/checkin",
        metadata: { distance_m: Math.round(dist), accuracy_m: Math.round(freshFix.accuracy), platform },
      });
    } catch (err) {
      const errMsg = err instanceof Error ? err.message : String(err);
      setActionError(errMsg);
      void logTelemetry({
        level: "error",
        eventName: "attendance.mark_error",
        message: errMsg,
        route: "/checkin",
        metadata: { eventType, platform },
      });
    } finally {
      setSubmitting(false);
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
        <button type="button" onClick={() => { loadToday(); refreshLocation(); }} disabled={locating || submitting}>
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
              На iPhone Face ID, GPS и кнопка «На экран Домой» стабильно работают только в <strong>Safari</strong>.
              Нажмите значок браузера в углу экрана или скопируйте ссылку и откройте её в Safari.
            </p>
          </div>
        )}

        {/* Устройство и биометрия */}
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-blue-200/90 bg-blue-50/80 p-3.5 dark:border-blue-900/70 dark:bg-blue-950/35">
          <div className="flex min-w-0 items-center gap-2.5">
            <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-blue-600 text-white shadow-sm">
              <Smartphone className="h-4 w-4" />
            </span>
            <div className="min-w-0">
              <div className="text-xs font-bold text-slate-900 dark:text-white">
                {platform} • {authMethod}
              </div>
              <div className="text-[11px] text-slate-600 dark:text-slate-300">
                {bioBound
                  ? "Ключ устройства сохранён — быстрое подтверждение при отметке"
                  : "При первой отметке или нажатии кнопки привяжите Face ID / отпечаток"}
              </div>
            </div>
          </div>
          <div className="flex w-full flex-wrap gap-2 sm:w-auto">
            <button
              type="button"
              className="sm flex-1 border-blue-300 bg-white text-blue-700 hover:bg-blue-50 sm:flex-none dark:border-blue-800 dark:bg-slate-900 dark:text-blue-300 dark:hover:bg-blue-950/60"
              disabled={testingBio || submitting}
              onClick={handleTestBiometric}
            >
              {testingBio ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <KeyRound className="h-3.5 w-3.5" />}
              {bioBound ? "Проверить Face ID / Отпечаток" : "Привязать Face ID / Отпечаток"}
            </button>
            {bioBound && (
              <button
                type="button"
                className="sm text-slate-600 hover:text-rose-600 dark:text-slate-300"
                disabled={testingBio || submitting}
                onClick={handleUnlinkBiometric}
                title="Удалить ключ биометрии с этого телефона"
              >
                <XCircle className="h-3.5 w-3.5" />
                Отвязать устройство
              </button>
            )}
          </div>
        </div>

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

        {actionError && (
          <div className="error flex items-start gap-2">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{actionError}</span>
          </div>
        )}

        {actionSuccess && (
          <div className="success flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4 shrink-0" />
            <span>{actionSuccess}</span>
          </div>
        )}

        {/* Кнопки отметки с биометрией */}
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <button
            type="button"
            disabled={!canAct || isInside}
            onClick={() => handleMark("check_in")}
            className="primary h-14 rounded-xl text-base font-semibold"
          >
            {submitting ? <Loader2 className="h-5 w-5 animate-spin" /> : <LogIn className="h-5 w-5" />}
            Пришел на работу
          </button>

          <button
            type="button"
            disabled={!canAct || !isInside}
            onClick={() => handleMark("check_out")}
            className="h-14 rounded-xl border-2 border-slate-300 bg-white text-base font-semibold text-slate-800 hover:bg-slate-50 dark:border-slate-700 dark:bg-[#0b1428] dark:text-white dark:hover:bg-[#111d38]"
          >
            {submitting ? <Loader2 className="h-5 w-5 animate-spin" /> : <LogOut className="h-5 w-5" />}
            Ушел с работы
          </button>
        </div>

        <div className="flex items-start gap-2.5 rounded-xl border border-slate-200/80 bg-white/70 p-3.5 text-xs text-slate-500 dark:border-slate-800 dark:bg-slate-900/60 dark:text-slate-400">
          <div className="mt-0.5 flex shrink-0 items-center gap-1 text-blue-600 dark:text-blue-400">
            <Fingerprint className="h-4 w-4" />
            <ShieldCheck className="h-4 w-4" />
          </div>
          <span>
            Подтверждение выполняется через <strong>Face ID / Touch ID / отпечаток или код-пароль экрана</strong> (WebAuthn)
            без передачи биометрии на сервер. На iPhone откройте в Safari → «Поделиться» → «На экран Домой», чтобы открывать как приложение с Face ID и автозаполнением паролей.
          </span>
        </div>
      </div>
    </PageTransition>
  );
}
