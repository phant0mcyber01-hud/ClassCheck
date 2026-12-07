import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  AlertCircle,
  Camera,
  Check,
  ChevronDown,
  ChevronUp,
  Clock,
  LayoutDashboard,
  Loader2,
  MapPin,
  RefreshCw,
  ScanFace,
  ShieldCheck,
  Wifi,
  WifiOff,
} from "lucide-react";
import { useAuth } from "../auth";
import { FaceScannerModal, type FaceScanResult } from "../components/FaceScannerModal";
import {
  fetchFaceProfileStatus,
  registerFaceProfile,
  verifyFaceAndCheckIn,
} from "../faceAuth";
import { evaluateGeofence, isValidPolygon } from "../geo";
import { supabase } from "../supabase";
import { detectPlatform, logTelemetry } from "../telemetry";
import type { EventType, FaceProfile } from "../types";
import { detectIosInAppBrowser, formatTime, humanError, todayInTz } from "../utils";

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
  | { kind: "checkin"; eventType: EventType };

interface SuccessOverlay {
  eventType: EventType;
  timeText: string;
  similarity: number;
  lateMinutes: number;
  earlyMinutes: number;
  distanceMeters: number;
  targetDate: string;
}

function initialsOf(name: string): string {
  const parts = name
    .trim()
    .split(/\s+/)
    .map((w) => w.replace(/^[^A-Za-zА-Яа-яЁё0-9]+/, ""))
    .filter(Boolean);
  if (parts.length === 0) return "?";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[1][0]).toUpperCase();
}

function getGreeting(hour: number): string {
  if (hour >= 5 && hour < 12) return "Доброе утро";
  if (hour >= 12 && hour < 18) return "Добрый день";
  return "Добрый вечер";
}

function currentClockInTz(tz: string): { hhmm: string; hour: number; totalMinutes: number } {
  const now = new Date();
  try {
    const parts = new Intl.DateTimeFormat("ru-RU", {
      timeZone: tz,
      hour: "2-digit",
      minute: "2-digit",
      hour12: false,
    }).formatToParts(now);
    const h = Number(parts.find((p) => p.type === "hour")?.value ?? now.getHours());
    const m = Number(parts.find((p) => p.type === "minute")?.value ?? now.getMinutes());
    return {
      hhmm: `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`,
      hour: h,
      totalMinutes: h * 60 + m,
    };
  } catch {
    const h = now.getHours();
    const m = now.getMinutes();
    return {
      hhmm: `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`,
      hour: h,
      totalMinutes: h * 60 + m,
    };
  }
}

function parseHhMmToMinutes(hhmm: string): number {
  const [h, m] = hhmm.slice(0, 5).split(":").map(Number);
  if (!Number.isFinite(h) || !Number.isFinite(m)) return 8 * 60 + 15;
  return h * 60 + m;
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
        throw new Error("Нет разрешения на геолокацию. Разрешите GPS в настройках браузера");
      }
      break;
    }
    if (i < 2) await new Promise((r) => setTimeout(r, 600));
  }

  if (fixes.length === 0) {
    if (lastErr?.code === 2) {
      throw new Error("Не удалось определить координаты. Проверьте, включён ли GPS");
    }
    throw new Error("Таймаут GPS. Подойдите к окну и нажмите «Обновить местоположение»");
  }

  fixes.sort((a, b) => a.accuracy - b.accuracy);
  return fixes[0];
}

function translateRpcError(msg: string): string {
  if (msg.includes("MOCK_LOCATION")) return "Обнаружена подмена GPS. Отметка заблокирована";
  if (msg.includes("OUT_OF_ZONE")) {
    const d = /OUT_OF_ZONE:(\d+)/.exec(msg)?.[1];
    return `Вы вне территории школы${d ? ` (${d} м)` : ""}`;
  }
  if (msg.includes("ALREADY_CHECKED_IN")) return "Приход уже отмечен";
  if (msg.includes("NOT_CHECKED_IN")) return "Сначала отметьте приход";
  if (msg.includes("FACE_PROFILE_BOUND")) return "Отметка возможна только через камеру";
  if (msg.includes("USER_INACTIVE")) return "Учётная запись деактивирована";
  if (msg.includes("SCHOOL_NOT_SET")) return "Учётная запись не привязана к школе";
  return humanError(msg);
}

export default function CheckInPage() {
  const { profile, school } = useAuth();
  const p = profile!;
  const s = school!;
  const tz = s.timezone;
  const platform = detectPlatform();
  const iosInApp = detectIosInAppBrowser();
  const isAdmin = p.role === "admin" || p.role === "developer";

  const [clock, setClock] = useState(() => currentClockInTz(tz));
  const [today, setToday] = useState<TodayState | null>(null);
  const [loadingToday, setLoadingToday] = useState(true);

  const [locating, setLocating] = useState(false);
  const [fix, setFix] = useState<GpsFix | null>(null);
  const [distance, setDistance] = useState<number | null>(null);
  const [locationError, setLocationError] = useState<string | null>(null);

  const [faceProfile, setFaceProfile] = useState<FaceProfile | null>(null);
  const [loadingFace, setLoadingFace] = useState(true);

  const [scannerTask, setScannerTask] = useState<ScannerTask | null>(null);
  const [successView, setSuccessView] = useState<SuccessOverlay | null>(null);
  const [countdown, setCountdown] = useState(6);

  const [helpOpen, setHelpOpen] = useState(false);
  const [manualBusy, setManualBusy] = useState(false);
  const [manualSentMsg, setManualSentMsg] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [actionSuccess, setActionSuccess] = useState<string | null>(null);
  const [online, setOnline] = useState(() => (typeof navigator !== "undefined" ? navigator.onLine : true));

  useEffect(() => {
    const id = window.setInterval(() => setClock(currentClockInTz(tz)), 1000);
    return () => window.clearInterval(id);
  }, [tz]);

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

  useEffect(() => {
    if (!successView) return;
    setCountdown(6);
    const id = window.setInterval(() => {
      setCountdown((c) => {
        if (c <= 1) {
          setSuccessView(null);
          return 0;
        }
        return c - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [successView]);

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
      setFix(measured);
      setDistance(geo.distanceMeters);
      void logTelemetry({
        level: "info",
        eventName: "gps.fix",
        message: `GPS: дистанция ${Math.round(geo.distanceMeters)} м (±${Math.round(measured.accuracy)} м)`,
        route: "/checkin",
        metadata: {
          distance_m: Math.round(geo.distanceMeters),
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
      void logTelemetry({ level: "warn", eventName: "gps.error", message: msg, route: "/checkin" });
    } finally {
      setLocating(false);
    }
  }, [s]);

  const loadFaceProfile = useCallback(async () => {
    setLoadingFace(true);
    try {
      const fp = await fetchFaceProfileStatus();
      setFaceProfile(fp);
    } catch {
      setFaceProfile(null);
    } finally {
      setLoadingFace(false);
    }
  }, []);

  useEffect(() => {
    void loadToday();
    void refreshLocation();
    void loadFaceProfile();
  }, [loadToday, refreshLocation, loadFaceProfile]);

  const hasPolygon = isValidPolygon(s.geofence_polygon);
  const inZone = distance !== null && (hasPolygon ? distance <= 0 : distance <= s.radius_meters);
  const outOfZone = !locating && (locationError !== null || (distance !== null && !inZone));
  const isInside = today?.last_event === "check_in";
  const isFinished = today?.last_event === "check_out";
  const startMins = parseHhMmToMinutes(s.work_start_time);

  async function requestManualAdminCheckIn(subKind: "gps_issue" | "face_issue", detail: string) {
    setManualBusy(true);
    setActionError(null);
    const { error } = await supabase.rpc("submit_attendance_request", {
      p_request_type: "manual_checkin",
      p_reason: detail,
      p_target_date: todayInTz(tz),
      p_target_time: clock.hhmm,
      p_sub_kind: subKind,
      p_comment: fix ? `Точность GPS ±${Math.round(fix.accuracy)} м` : null,
    });
    setManualBusy(false);
    if (error) {
      setActionError(humanError(error));
    } else {
      setManualSentMsg("Запрос отправлен администратору. Статус виден в разделе «История».");
    }
  }

  async function handleFaceCaptured(result: FaceScanResult) {
    const task = scannerTask;
    if (!task) return;

    if (task.kind === "register") {
      const saved = await registerFaceProfile(result.descriptor);
      setFaceProfile(saved);
      setScannerTask(null);
      setActionError(null);
      setActionSuccess("Лицо сохранено! Теперь вы можете отмечаться одним касанием.");
      void logTelemetry({
        level: "info",
        eventName: "face.register_ok",
        message: "Регистрация лица через камеру успешна",
        route: "/checkin",
        metadata: { platform },
      });
      return;
    }

    const freshFix = await measureBestGps();
    const geo = evaluateGeofence(freshFix.lat, freshFix.lng, s);
    setFix(freshFix);
    setDistance(geo.distanceMeters);

    if (!geo.inZone) {
      throw new Error(`Вы вне территории школы (${Math.round(geo.distanceMeters)} м)`);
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
      navigator.vibrate?.(18);

      const nowClock = currentClockInTz(tz);
      const diff = nowClock.totalMinutes - startMins;
      setSuccessView({
        eventType: task.eventType,
        timeText: nowClock.hhmm,
        similarity: res.similarity,
        lateMinutes: diff > 0 ? diff : 0,
        earlyMinutes: diff <= 0 ? Math.abs(diff) : 0,
        distanceMeters: Math.round(geo.distanceMeters),
        targetDate: todayInTz(tz),
      });

      void logTelemetry({
        level: "info",
        eventName: task.eventType === "check_in" ? "attendance.checkin_ok" : "attendance.checkout_ok",
        message: `${task.eventType === "check_in" ? "Приход" : "Уход"} зафиксирован (${res.similarity}%)`,
        route: "/checkin",
        metadata: {
          distance_m: Math.round(geo.distanceMeters),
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

  // 05-check-in-success Celebration Screen
  if (successView) {
    const isCheckIn = successView.eventType === "check_in";
    const isLate = isCheckIn && successView.lateMinutes > 0;
    return (
      <div className="flex min-h-[100dvh] flex-col items-center px-5 pb-10 pt-10 text-center">
        <div className="cg-pop flex h-[96px] w-[96px] items-center justify-center rounded-full bg-white text-[#1F9D5B] shadow-[0_14px_34px_rgba(16,35,120,0.18)]">
          <Check className="h-12 w-12" strokeWidth={3} />
        </div>

        <h1 className="mb-0 mt-5 text-[28px] font-bold tracking-tight text-white">
          {isCheckIn ? "Приход отмечен" : "Уход отмечен"}
        </h1>
        <div className="mt-2 text-[68px] font-bold leading-none tracking-[-0.04em] text-[#111318] tabular-nums dark:text-white">
          {successView.timeText}
        </div>

        <div className="mt-4">
          {isCheckIn ? (
            isLate ? (
              <span className="inline-flex h-9 items-center gap-2 rounded-full bg-[#FFF4E0] px-4 text-[15px] font-semibold text-[#7A4A00]">
                Опоздание на {successView.lateMinutes} мин
              </span>
            ) : (
              <span className="inline-flex h-9 items-center gap-2 rounded-full bg-[#EAF6EF] px-4 text-[15px] font-semibold text-[#14532D]">
                Вовремя · за {successView.earlyMinutes} мин до начала
              </span>
            )
          ) : (
            <span className="inline-flex h-9 items-center gap-2 rounded-full bg-[#EAF6EF] px-4 text-[15px] font-semibold text-[#14532D]">
              Хорошего вечера!
            </span>
          )}
        </div>

        <div className="cg-card mt-6 w-full divide-y divide-[#EEF0F4] p-4 text-left dark:divide-slate-800">
          <div className="flex items-center justify-between py-2.5 text-[15px]">
            <span className="text-[#5A606C] dark:text-slate-400">Место</span>
            <span className="font-semibold text-[#111318] dark:text-white">
              {s.name} ({successView.distanceMeters} м)
            </span>
          </div>
          <div className="flex items-center justify-between py-2.5 text-[15px]">
            <span className="text-[#5A606C] dark:text-slate-400">Лицо</span>
            <span className="inline-flex items-center gap-1.5 font-semibold text-[#14532D] dark:text-emerald-400">
              <ShieldCheck className="h-4 w-4" />
              Подтверждено ({successView.similarity}%)
            </span>
          </div>
        </div>

        <div className="mt-auto flex w-full flex-col gap-3 pt-6">
          {isLate && (
            <Link
              to={`/late-reason?date=${encodeURIComponent(successView.targetDate)}&time=${encodeURIComponent(successView.timeText)}&late=${successView.lateMinutes}`}
              className="flex h-[56px] w-full items-center justify-center rounded-[20px] bg-[#FFF4E0] text-[16px] font-semibold text-[#7A4A00] no-underline"
            >
              Указать причину опоздания
            </Link>
          )}
          <button
            type="button"
            onClick={() => setSuccessView(null)}
            className="primary h-[64px] w-full rounded-[22px] text-[19px] font-semibold"
          >
            Готово
          </button>
          <span className="text-[13px] text-[#5A606C] dark:text-slate-400">
            Возврат на главную через {countdown} сек…
          </span>
        </div>
      </div>
    );
  }

  // Format first arrival status text
  const firstInText = today?.first_in ? formatTime(today.first_in, tz) : null;
  const lastOutText = today?.last_timestamp ? formatTime(today.last_timestamp, tz) : null;
  const firstInLate =
    firstInText && firstInText !== "—" && parseHhMmToMinutes(firstInText) > startMins;

  return (
    <div className="flex min-h-full flex-col px-5 pb-32 pt-6">
      {/* Top Greeting Header */}
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0 text-white">
          <div className="text-[15px] text-[#DCE5FF]">{getGreeting(clock.hour)}</div>
          <h1 className="m-0 mt-0.5 truncate text-[26px] font-bold leading-tight tracking-[-0.02em] text-white">
            {p.full_name}
          </h1>
          <div className="mt-1 truncate text-[13px] text-[#DCE5FF]/90">
            {s.name} · начало в {s.work_start_time.slice(0, 5)}
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-2">
          {isAdmin && (
            <Link
              to="/presence"
              title="Панель администратора"
              className="inline-flex h-10 items-center gap-1.5 rounded-full bg-white/20 px-3 text-[13px] font-semibold text-white no-underline hover:bg-white/30"
            >
              <LayoutDashboard className="h-4 w-4" />
              <span>Админ</span>
            </Link>
          )}
          <Link
            to="/profile"
            aria-label="Профиль"
            className="flex h-11 w-11 items-center justify-center rounded-full border-2 border-white/60 bg-white/20 text-[15px] font-semibold text-white no-underline"
          >
            {initialsOf(p.full_name)}
          </Link>
        </div>
      </div>

      {/* Offline / iOS in-app alerts */}
      {!online && (
        <div className="error mt-4 flex items-center gap-2 text-[14px]">
          <WifiOff className="h-5 w-5 shrink-0" />
          <span>Нет подключения к интернету</span>
        </div>
      )}

      {iosInApp && (
        <div className="mt-4 rounded-[18px] bg-[#FFF4E0] p-3.5 text-[13px] text-[#7A4A00]">
          <strong>Открыто в {iosInApp}.</strong> Для стабильной работы камеры и GPS на iPhone откройте ссылку в <strong>Safari</strong>.
        </div>
      )}

      {/* Interactive GPS Zone Card (01-home / 02-out-of-zone) */}
      <div className="cg-card mt-5 overflow-hidden p-3.5">
        <div className="relative h-[132px] overflow-hidden rounded-[18px] bg-[#E9EFF8] dark:bg-slate-900">
          {/* Subtle architectural map grid */}
          <div
            className="absolute inset-0 opacity-80"
            style={{
              backgroundImage:
                "linear-gradient(rgba(45,91,239,0.08) 1px, transparent 1px), linear-gradient(90deg, rgba(45,91,239,0.08) 1px, transparent 1px)",
              backgroundSize: "22px 22px",
            }}
          />
          {/* Stylized school geofence circle */}
          <div
            className={`absolute left-1/2 top-1/2 h-[108px] w-[108px] -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-dashed transition-colors ${
              outOfZone
                ? "border-[#F06A1D]/70 bg-[#F06A1D]/10"
                : "border-[#2D5BEF]/60 bg-[#2D5BEF]/12"
            }`}
          />
          {/* School building badge */}
          <div className="absolute left-1/2 top-1/2 flex -translate-x-1/2 -translate-y-1/2 flex-col items-center">
            <span className="rounded-lg bg-[#111318] px-2.5 py-1 text-[11px] font-semibold text-white shadow">
              {s.name.length > 22 ? `${s.name.slice(0, 22)}…` : s.name}
            </span>
          </div>

          {/* Live User GPS Dot */}
          {!locating && fix && (
            <div
              className="absolute transition-all duration-500"
              style={{
                left: inZone ? "56%" : "84%",
                top: inZone ? "64%" : "24%",
              }}
            >
              <span
                className={`relative flex h-4 w-4 items-center justify-center rounded-full border-2 border-white shadow ${
                  inZone ? "bg-[#1F9D5B]" : "bg-[#F06A1D]"
                }`}
              >
                <span
                  className={`absolute inline-flex h-full w-full animate-ping rounded-full opacity-60 ${
                    inZone ? "bg-[#1F9D5B]" : "bg-[#F06A1D]"
                  }`}
                />
              </span>
            </div>
          )}

          {/* Top-left zone status pill */}
          <div className="absolute left-2.5 top-2.5 inline-flex items-center gap-1.5 rounded-full bg-white/95 px-2.5 py-1 text-[12px] font-semibold text-[#111318] shadow-sm dark:bg-slate-900/90 dark:text-white">
            <MapPin className={`h-3.5 w-3.5 ${outOfZone ? "text-[#F06A1D]" : "text-[#2D5BEF]"}`} />
            <span>
              {locating
                ? "Ищем GPS…"
                : inZone
                  ? hasPolygon
                    ? "В контуре школы"
                    : `${Math.round(distance ?? 0)} м от ворот`
                  : distance !== null
                    ? `${Math.round(distance)} м от школы`
                    : "GPS недоступен"}
            </span>
          </div>

          {/* Refresh button on map */}
          <button
            type="button"
            disabled={locating}
            onClick={() => void refreshLocation()}
            aria-label="Обновить геолокацию"
            className="sm absolute right-2.5 top-2.5 flex h-8 w-8 items-center justify-center rounded-full border-0 bg-white/95 p-0 text-[#111318] shadow-sm hover:bg-white dark:bg-slate-900/90 dark:text-white"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${locating ? "animate-spin text-[#2D5BEF]" : ""}`} />
          </button>

          {/* Bottom-left mono GPS telemetry */}
          {fix && (
            <div className="font-mono-gps absolute bottom-2 left-2.5 rounded-md bg-[#111318]/75 px-2 py-0.5 text-[11px] text-white backdrop-blur-sm">
              {fix.lat.toFixed(4)}, {fix.lng.toFixed(4)} · ±{Math.round(fix.accuracy)}м
            </div>
          )}
        </div>
      </div>

      {/* Big Live Clock + Status Pill */}
      <div className="mt-6 flex flex-col items-center text-center">
        <div className="text-[60px] font-bold leading-none tracking-[-0.04em] text-[#111318] tabular-nums dark:text-white">
          {clock.hhmm}
        </div>

        <div className="mt-3 flex flex-wrap justify-center gap-2">
          {locating && !fix ? (
            <span className="inline-flex h-9 items-center gap-2 rounded-full bg-[#F1F2F5] px-4 text-[15px] font-medium text-[#5A606C] dark:bg-slate-800 dark:text-slate-300">
              <Loader2 className="h-4 w-4 animate-spin text-[#2D5BEF]" />
              Определяем местоположение…
            </span>
          ) : outOfZone ? (
            <span className="inline-flex h-9 items-center gap-2 rounded-full bg-[#FFF1E8] px-4 text-[15px] font-semibold text-[#9A3A08] dark:bg-orange-950/50 dark:text-orange-300">
              <span className="h-2.5 w-2.5 rounded-full bg-[#F06A1D]" />
              {distance !== null ? `Вы вне зоны · ${Math.round(distance)} м` : "Нет сигнала GPS"}
            </span>
          ) : isInside ? (
            <span
              className={`inline-flex h-9 items-center gap-2 rounded-full px-4 text-[15px] font-semibold ${
                firstInLate
                  ? "bg-[#FFF4E0] text-[#7A4A00] dark:bg-amber-950/50 dark:text-amber-200"
                  : "bg-[#EAF6EF] text-[#14532D] dark:bg-emerald-950/50 dark:text-emerald-300"
              }`}
            >
              <span
                className={`h-2.5 w-2.5 rounded-full ${firstInLate ? "bg-[#F2A516]" : "bg-[#1F9D5B]"}`}
              />
              Приход в {firstInText} · {firstInLate ? "опоздание" : "вовремя"}
            </span>
          ) : isFinished ? (
            <span className="inline-flex h-9 items-center gap-2 rounded-full bg-[#F1F2F5] px-4 text-[15px] font-semibold text-[#4A5060] dark:bg-slate-800 dark:text-slate-300">
              <Clock className="h-4 w-4" />
              День завершён · {firstInText} – {lastOutText}
            </span>
          ) : (
            <span className="inline-flex h-9 items-center gap-2 rounded-full bg-[#EAF6EF] px-4 text-[15px] font-semibold text-[#14532D] dark:bg-emerald-950/50 dark:text-emerald-300">
              <span className="h-2.5 w-2.5 rounded-full bg-[#1F9D5B]" />
              Вы в школе
            </span>
          )}
        </div>
      </div>

      {/* Inline alerts */}
      {actionError && (
        <div role="alert" className="error mt-4 flex items-start gap-2 text-[14px]">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{actionError}</span>
        </div>
      )}
      {actionSuccess && (
        <div role="status" className="success mt-4 flex items-center gap-2 text-[14px]">
          <Check className="h-4 w-4 shrink-0" />
          <span>{actionSuccess}</span>
        </div>
      )}
      {manualSentMsg && (
        <div role="status" className="success mt-4 flex items-center gap-2 text-[14px]">
          <Check className="h-4 w-4 shrink-0" />
          <span>{manualSentMsg}</span>
        </div>
      )}

      {/* Primary Action Area */}
      <div className="mt-6 flex flex-col gap-3">
        {!loadingFace && !faceProfile ? (
          /* First-time face onboarding prompt */
          <div className="cg-card border-2 border-[#2D5BEF]/25 p-4 text-center">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-[#EEF2FE] text-[#2D5BEF] dark:bg-blue-950/60 dark:text-blue-300">
              <ScanFace className="h-6 w-6" />
            </div>
            <div className="mt-2.5 text-[17px] font-bold text-[#111318] dark:text-white">
              Первый вход: добавьте лицо
            </div>
            <p className="mb-4 mt-1 text-[14px] text-[#5A606C] dark:text-slate-400">
              Сделайте короткий скан фронтальной камерой один раз, чтобы отмечаться за 2 секунды.
            </p>
            <button
              type="button"
              onClick={() => {
                setActionError(null);
                setScannerTask({ kind: "register" });
              }}
              className="primary h-[60px] w-full rounded-[20px] text-[17px] font-semibold"
            >
              <Camera className="h-5 w-5" />
              Сфотографировать лицо
            </button>
          </div>
        ) : outOfZone ? (
          /* 02-out-of-zone CTA + Help Card */
          <>
            <button
              type="button"
              disabled
              className="h-[72px] w-full rounded-[24px] border-2 border-dashed border-[#DDE1E8] bg-[#F5F7FB] text-[20px] font-semibold text-[#6B7180] opacity-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-500"
            >
              {isInside ? "Отметить уход" : "Отметить приход"}
            </button>

            <button
              type="button"
              disabled={locating}
              onClick={() => void refreshLocation()}
              className="mx-auto h-11 rounded-full border-0 bg-[#EEF2FE] px-5 text-[15px] font-semibold text-[#2D5BEF] hover:bg-[#E1E8FD] dark:bg-blue-950/60 dark:text-blue-300"
            >
              <RefreshCw className={`h-4 w-4 ${locating ? "animate-spin" : ""}`} />
              Обновить местоположение
            </button>

            {locationError && (
              <p className="m-0 text-center text-[13px] text-[#9A3A08] dark:text-orange-300">{locationError}</p>
            )}

            {/* Expandable "Вы в школе, но видите это?" card */}
            <div className="cg-card mt-1 overflow-hidden">
              <button
                type="button"
                onClick={() => setHelpOpen((v) => !v)}
                className="flex w-full items-center justify-between border-0 bg-transparent px-4 py-3.5 text-left text-[15px] font-semibold text-[#111318] hover:bg-[#F8F9FB] dark:text-white dark:hover:bg-slate-800/50"
              >
                <span>Вы в школе, но видите это?</span>
                {helpOpen ? <ChevronUp className="h-5 w-5 text-[#5A606C]" /> : <ChevronDown className="h-5 w-5 text-[#5A606C]" />}
              </button>

              {helpOpen && (
                <div className="space-y-3 border-t border-[#EEF0F4] px-4 pb-4 pt-3 dark:border-slate-800">
                  <div className="flex items-start gap-2.5 text-[14px] text-[#3A3F4B] dark:text-slate-300">
                    <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-[#2D5BEF]" />
                    <span>Подойдите к окну или выйдите на крыльцо — стены здания ослабляют GPS.</span>
                  </div>
                  <div className="flex items-start gap-2.5 text-[14px] text-[#3A3F4B] dark:text-slate-300">
                    <Wifi className="mt-0.5 h-4 w-4 shrink-0 text-[#2D5BEF]" />
                    <span>Включите Wi-Fi (даже без подключения к сети он помогает уточнить позицию).</span>
                  </div>
                  <button
                    type="button"
                    disabled={manualBusy || Boolean(manualSentMsg)}
                    onClick={() =>
                      void requestManualAdminCheckIn(
                        "gps_issue",
                        distance !== null
                          ? `GPS показал ${Math.round(distance)} м от школы`
                          : locationError || "Сбой GPS в здании школы",
                      )
                    }
                    className="h-[52px] w-full rounded-[16px] border-0 bg-[#111318] text-[15px] font-semibold text-white hover:bg-[#232732] dark:bg-slate-800"
                  >
                    {manualBusy ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
                    {manualSentMsg ? "Запрос отправлен" : "Попросить администратора отметить"}
                  </button>
                </div>
              )}
            </div>
          </>
        ) : (
          /* 01-home Primary 72px CTA */
          <button
            type="button"
            disabled={!online || locating || loadingToday || loadingFace}
            onClick={() => {
              setActionError(null);
              setActionSuccess(null);
              setScannerTask({ kind: "checkin", eventType: isInside ? "check_out" : "check_in" });
            }}
            className={`h-[72px] w-full rounded-[24px] border-0 text-[20px] font-semibold transition ${
              isInside
                ? "bg-[#111318] text-white shadow-[0_12px_28px_rgba(17,19,24,0.22)] hover:bg-[#222631] dark:bg-slate-800"
                : "bg-[#2D5BEF] text-white shadow-[0_12px_28px_rgba(45,91,239,0.34)] hover:bg-[#1E44C8]"
            }`}
          >
            {loadingToday || locating ? (
              <Loader2 className="h-5 w-5 animate-spin" />
            ) : (
              <ScanFace className="h-6 w-6" />
            )}
            {isInside ? "Отметить уход" : isFinished ? "Отметить приход снова" : "Отметить приход"}
          </button>
        )}

        {/* Secondary link: Не смогу прийти или опоздаю */}
        <div className="pt-2 text-center">
          <Link to="/absence" className="text-[15px] font-semibold text-[#2D5BEF] no-underline hover:underline dark:text-blue-400">
            Не смогу прийти или опоздаю
          </Link>
        </div>
      </div>

      {/* Face Scan Modal (03-face-scan + 04-scan-failed) */}
      {scannerTask && (
        <FaceScannerModal
          mode={scannerTask.kind === "register" ? "register" : "verify"}
          title={
            scannerTask.kind === "register"
              ? "Регистрация лица"
              : "Посмотрите в камеру"
          }
          subtitle={
            scannerTask.kind === "register"
              ? "Сделаем 3 кадра и сохраним ваш эталон"
              : "Держите телефон прямо перед лицом"
          }
          onCancel={() => setScannerTask(null)}
          onCaptured={handleFaceCaptured}
          onRequestManual={
            scannerTask.kind === "checkin"
              ? (detail) => {
                  setScannerTask(null);
                  void requestManualAdminCheckIn("face_issue", `Не сработала камера: ${detail.slice(0, 120)}`);
                }
              : undefined
          }
        />
      )}
    </div>
  );
}
