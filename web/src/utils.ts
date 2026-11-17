// Работа со временем в часовом поясе школы.

export function formatTime(iso: string | null | undefined, tz: string): string {
  if (!iso) return "—";
  return new Intl.DateTimeFormat("ru-RU", { timeZone: tz, hour: "2-digit", minute: "2-digit" }).format(new Date(iso));
}

export function formatDateTime(iso: string | null | undefined, tz: string): string {
  if (!iso) return "—";
  return new Intl.DateTimeFormat("ru-RU", {
    timeZone: tz,
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(iso));
}

/** Локальная дата/время школы в формате для <input type="datetime-local">: YYYY-MM-DDTHH:mm */
export function toLocalInput(iso: string, tz: string): string {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: tz,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(new Date(iso));
  const get = (t: string) => parts.find((p) => p.type === t)?.value ?? "00";
  return `${get("year")}-${get("month")}-${get("day")}T${get("hour")}:${get("minute")}`;
}

/** Сегодняшняя дата школы, YYYY-MM-DD */
export function todayInTz(tz: string): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: tz, year: "numeric", month: "2-digit", day: "2-digit" }).format(
    new Date(),
  );
}

export function formatMinutes(min: number): string {
  const h = Math.floor(min / 60);
  const m = min % 60;
  return `${h}:${String(m).padStart(2, "0")}`;
}

export function monthBounds(ym: string): { from: string; to: string; days: string[] } {
  const [y, m] = ym.split("-").map(Number);
  const last = new Date(Date.UTC(y, m, 0)).getUTCDate();
  const days = Array.from({ length: last }, (_, i) => `${ym}-${String(i + 1).padStart(2, "0")}`);
  return { from: days[0], to: days[days.length - 1], days };
}

/** Дни между from и to включительно (YYYY-MM-DD) */
export function daysBetween(from: string, to: string): string[] {
  const res: string[] = [];
  const d = new Date(`${from}T00:00:00Z`);
  const end = new Date(`${to}T00:00:00Z`);
  while (d <= end && res.length < 400) {
    res.push(d.toISOString().slice(0, 10));
    d.setUTCDate(d.getUTCDate() + 1);
  }
  return res;
}

const ERRORS: Record<string, string> = {
  FORBIDDEN: "Недостаточно прав",
  REASON_REQUIRED: "Укажите причину правки",
  NOT_FOUND: "Запись не найдена",
  LOG_ANNULLED: "Запись уже аннулирована",
  CANNOT_DEMOTE_SELF: "Нельзя деактивировать себя или снять с себя роль завуча",
  "Invalid login credentials": "Неверный email или пароль",
};

export function humanError(e: unknown): string {
  const msg = e instanceof Error ? e.message : typeof e === "object" && e && "message" in e ? String((e as { message: unknown }).message) : String(e);
  for (const [k, v] of Object.entries(ERRORS)) if (msg.includes(k)) return v;
  return msg;
}
