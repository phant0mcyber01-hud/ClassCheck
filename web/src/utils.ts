// Работа со временем в часовом поясе школы и защита персональных данных (ПДн).

const FALLBACK_TZ = "Europe/Moscow";

function safeZone(tz: string | null | undefined): string {
  const candidate = (tz ?? "").trim() || FALLBACK_TZ;
  try {
    new Intl.DateTimeFormat("en-US", { timeZone: candidate }).format(new Date());
    return candidate;
  } catch {
    return FALLBACK_TZ;
  }
}

export function formatTime(iso: string | null | undefined, tz: string): string {
  if (!iso) return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "—";
  try {
    return new Intl.DateTimeFormat("ru-RU", {
      timeZone: safeZone(tz),
      hour: "2-digit",
      minute: "2-digit",
    }).format(d);
  } catch {
    return "—";
  }
}

export function formatDateTime(iso: string | null | undefined, tz: string): string {
  if (!iso) return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "—";
  try {
    return new Intl.DateTimeFormat("ru-RU", {
      timeZone: safeZone(tz),
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    }).format(d);
  } catch {
    return "—";
  }
}

/** Локальная дата/время школы в формате для <input type="datetime-local">: YYYY-MM-DDTHH:mm */
export function toLocalInput(iso: string, tz: string): string {
  const d = new Date(iso);
  const validDate = Number.isNaN(d.getTime()) ? new Date() : d;
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: safeZone(tz),
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(validDate);
  const get = (t: string) => parts.find((p) => p.type === t)?.value ?? "00";
  return `${get("year")}-${get("month")}-${get("day")}T${get("hour")}:${get("minute")}`;
}

/** Сегодняшняя дата школы, YYYY-MM-DD */
export function todayInTz(tz: string): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: safeZone(tz),
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
}

/** Дата события (YYYY-MM-DD) в часовом поясе школы с защитой от невалидных значений */
export function dayKeyInTz(iso: string | null | undefined, tz: string): string {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  try {
    return new Intl.DateTimeFormat("en-CA", {
      timeZone: safeZone(tz),
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).format(d);
  } catch {
    return "";
  }
}

export function formatMinutes(min: number): string {
  if (!Number.isFinite(min) || min < 0) return "0:00";
  const h = Math.floor(min / 60);
  const m = Math.round(min % 60);
  return `${h}:${String(m).padStart(2, "0")}`;
}

export function monthBounds(ym: string): { from: string; to: string; days: string[] } {
  const validYm = /^\d{4}-(0[1-9]|1[0-2])$/.test(ym) ? ym : new Date().toISOString().slice(0, 7);
  const [y, m] = validYm.split("-").map(Number);
  const last = new Date(Date.UTC(y, m, 0)).getUTCDate();
  const days = Array.from({ length: last }, (_, i) => `${validYm}-${String(i + 1).padStart(2, "0")}`);
  return { from: days[0], to: days[days.length - 1], days };
}

/** Дни между from и to включительно (YYYY-MM-DD) */
export function daysBetween(from: string, to: string): string[] {
  if (!from || !to) return [];
  const d = new Date(`${from}T00:00:00Z`);
  const end = new Date(`${to}T00:00:00Z`);
  if (Number.isNaN(d.getTime()) || Number.isNaN(end.getTime()) || d > end) return [];
  const res: string[] = [];
  while (d <= end && res.length < 400) {
    res.push(d.toISOString().slice(0, 10));
    d.setUTCDate(d.getUTCDate() + 1);
  }
  return res;
}

// ---------------------------------------------------------------------
// Защита персональных данных (ПДн) и санитизация телеметрии
// ---------------------------------------------------------------------

export function maskEmail(email: string | null | undefined): string {
  if (!email) return "—";
  const clean = email.trim();
  const at = clean.indexOf("@");
  if (at <= 0) return "***";
  const local = clean.slice(0, at);
  const domain = clean.slice(at + 1);
  if (local.length <= 2) {
    return `${local[0]}***@${domain}`;
  }
  return `${local[0]}***${local[local.length - 1]}@${domain}`;
}

export function maskFullName(name: string | null | undefined): string {
  if (!name) return "—";
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "—";
  if (parts.length === 1) {
    return parts[0].length <= 2 ? `${parts[0][0]}*` : `${parts[0].slice(0, 2)}***`;
  }
  return [parts[0], ...parts.slice(1).map((p) => `${p[0]}.`)].join(" ");
}

const SENSITIVE_META_KEYS = new Set([
  "password",
  "passwd",
  "secret",
  "token",
  "access_token",
  "refresh_token",
  "apikey",
  "authorization",
  "lat",
  "lng",
  "latitude",
  "longitude",
  "client_lat",
  "client_lng",
  "rawid",
  "credential",
  "credential_id",
  "signature",
  "attestation",
  "attestation_object",
  "authenticator_data",
  "client_data_json",
  "public_key_spki",
  "challenge",
  "descriptor",
  "descriptor_2",
  "face_descriptor",
  "embedding",
]);

/**
 * Защита выгрузки в CSV / Excel от инъекции формул (CWE-1236: =, +, -, @, TAB, CR).
 */
export function sanitizeSpreadsheetCell(value: string | null | undefined): string {
  const s = String(value ?? "");
  if (!s) return "";
  if (/^[\t\r\n ]*[=+\-@]/.test(s) || /^[\t\r]/.test(s)) {
    return `'${s}`;
  }
  return s;
}

export function sanitizeTelemetryText(text: string | null | undefined): string {
  if (!text) return "";
  return text
    .replace(/eyJ[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+/g, "[JWT_REDACTED]")
    .replace(
      /\b(password|passwd|secret|token|apikey|access_token|refresh_token|authorization)\s*[:=]\s*[^\s,;'"&]+/gi,
      "$1=[REDACTED]",
    )
    .replace(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi, (m) => maskEmail(m))
    .replace(/\b-?\d{1,2}\.\d{5,}\s*,\s*-?\d{1,3}\.\d{5,}\b/g, "[COORDS_REDACTED]");
}

export function sanitizeTelemetryRoute(route: string | null | undefined): string {
  if (!route) return "/";
  const idx = route.indexOf("?");
  if (idx === -1) {
    return sanitizeTelemetryText(route).slice(0, 200);
  }
  const basePath = route.slice(0, idx);
  const params = new URLSearchParams(route.slice(idx + 1));
  for (const [k, v] of params.entries()) {
    if (SENSITIVE_META_KEYS.has(k.toLowerCase())) {
      params.set(k, "[REDACTED]");
    } else if (/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(v)) {
      params.set(k, "[id]");
    }
  }
  const qs = params.toString();
  const res = qs ? `${basePath}?${qs}` : basePath;
  return sanitizeTelemetryText(res).slice(0, 200);
}

export function sanitizeTelemetryMetadata(meta?: Record<string, unknown>, depth = 0): Record<string, unknown> {
  if (!meta || depth > 8) return {};
  const clean: Record<string, unknown> = {};
  for (const [key, val] of Object.entries(meta)) {
    if (SENSITIVE_META_KEYS.has(key.toLowerCase())) continue;
    if (typeof val === "string") {
      clean[key] = sanitizeTelemetryText(val).slice(0, 1000);
    } else if (Array.isArray(val)) {
      clean[key] = val.slice(0, 50).map((item) => {
        if (typeof item === "string") return sanitizeTelemetryText(item).slice(0, 1000);
        if (item && typeof item === "object" && !Array.isArray(item)) {
          return sanitizeTelemetryMetadata(item as Record<string, unknown>, depth + 1);
        }
        return item;
      });
    } else if (val && typeof val === "object") {
      clean[key] = sanitizeTelemetryMetadata(val as Record<string, unknown>, depth + 1);
    } else {
      clean[key] = val;
    }
  }
  return clean;
}

const ERRORS: Record<string, string> = {
  FORBIDDEN_DEVELOPER_ROLE: "Только разработчик может назначать или изменять роль разработчика",
  FORBIDDEN: "Недостаточно прав",
  REASON_REQUIRED: "Укажите причину правки",
  REASON_TOO_LONG: "Причина правки слишком длинная (максимум 500 символов)",
  NOT_FOUND: "Запись не найдена",
  LOG_ANNULLED: "Запись уже аннулирована",
  CANNOT_DEMOTE_SELF: "Нельзя деактивировать себя или снять с себя роль завуча",
  BIOMETRIC_DEVICE_BOUND: "К аккаунту привязан телефон: отметка возможна только с подтверждением Face ID / отпечатка",
  FACE_PROFILE_BOUND: "К аккаунту привязано лицо в базе: отметка возможна только через камеру на сайте",
  INVALID_TIMEZONE: "Указан некорректный часовой пояс школы",
  INVALID_SCHOOL_NAME: "Укажите корректное название школы",
  INVALID_FULL_NAME: "ФИО сотрудника должно содержать от 1 до 120 символов",
  INVALID_DATE_RANGE: "Выбран слишком большой или некорректный период (максимум 400 дней)",
  "Invalid login credentials": "Неверный email или пароль",
};

export function humanError(e: unknown): string {
  const msg =
    e instanceof Error
      ? e.message
      : typeof e === "object" && e && "message" in e
        ? String((e as { message: unknown }).message)
        : String(e);
  for (const [k, v] of Object.entries(ERRORS)) if (msg.includes(k)) return v;
  return msg;
}

/** Определяет встроенный браузер мессенджера на iPhone/iPad (Telegram, WhatsApp и др.), где iOS ограничивает Face ID и PWA */
export function detectIosInAppBrowser(
  ua: string = typeof navigator !== "undefined" ? navigator.userAgent : "",
  isStandalone: boolean = typeof window !== "undefined" &&
    ((window.navigator as Navigator & { standalone?: boolean }).standalone === true ||
      window.matchMedia?.("(display-mode: standalone)")?.matches === true),
): string | null {
  if (isStandalone || !/iPhone|iPad|iPod/i.test(ua)) return null;
  if (/Telegram|TGWebApp/i.test(ua)) return "Telegram";
  if (/WhatsApp/i.test(ua)) return "WhatsApp";
  if (/Instagram/i.test(ua)) return "Instagram";
  if (/FBAN|FBAV|Messenger/i.test(ua)) return "Facebook";
  if (/VKClient|\bVK\b/i.test(ua)) return "ВКонтакте";
  if (/AppleWebKit/i.test(ua) && !/Safari/i.test(ua) && !/CriOS|FxiOS|EdgiOS/i.test(ua)) {
    return "встроенный браузер";
  }
  return null;
}
