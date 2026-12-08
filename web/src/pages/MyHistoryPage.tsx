import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { Loader2 } from "lucide-react";
import { useAuth } from "../auth";
import { supabase } from "../supabase";
import type { AttendanceLog, AttendanceRequest } from "../types";
import { dayKeyInTz, formatTime, humanError, monthBounds, todayInTz } from "../utils";

function formatMonthTitle(ym: string): string {
  const [y, m] = ym.split("-").map(Number);
  if (!y || !m) return ym;
  const dt = new Date(Date.UTC(y, m - 1, 1));
  const label = dt.toLocaleDateString("ru-RU", { month: "long", year: "numeric", timeZone: "UTC" });
  return label.charAt(0).toUpperCase() + label.slice(1).replace(/\s*г\.?$/, "");
}

function formatDayHeading(isoDate: string): string {
  const [y, m, d] = isoDate.split("-").map(Number);
  if (!y || !m || !d) return isoDate;
  const dt = new Date(Date.UTC(y, m - 1, d));
  const wd = dt.toLocaleDateString("ru-RU", { weekday: "short", timeZone: "UTC" });
  const dm = dt.toLocaleDateString("ru-RU", { day: "numeric", month: "long", timeZone: "UTC" });
  return `${wd.charAt(0).toUpperCase() + wd.slice(1)}, ${dm}`;
}

function parseHhMm(hhmm: string): number {
  const [h, m] = hhmm.slice(0, 5).split(":").map(Number);
  if (!Number.isFinite(h) || !Number.isFinite(m)) return 8 * 60 + 15;
  return h * 60 + m;
}

export default function MyHistoryPage() {
  const { profile, school } = useAuth();
  const tz = school!.timezone;
  const currentMonth = todayInTz(tz).slice(0, 7);
  const startMins = parseHhMm(school!.work_start_time);

  const [month, setMonth] = useState(currentMonth);
  const [logs, setLogs] = useState<AttendanceLog[]>([]);
  const [requests, setRequests] = useState<AttendanceRequest[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    setLoading(true);
    const { from, to } = monthBounds(month);
    const fromBound = new Date(`${from}T00:00:00Z`);
    fromBound.setUTCDate(fromBound.getUTCDate() - 1);
    const toBound = new Date(`${to}T23:59:59Z`);
    toBound.setUTCDate(toBound.getUTCDate() + 1);

    Promise.all([
      supabase
        .from("attendance_logs")
        .select("*")
        .eq("user_id", profile!.id)
        .eq("is_annulled", false)
        .gte("server_timestamp", fromBound.toISOString())
        .lte("server_timestamp", toBound.toISOString())
        .order("server_timestamp", { ascending: true }),
      supabase
        .from("attendance_requests")
        .select("*")
        .eq("user_id", profile!.id)
        .gte("target_date", from)
        .lte("target_date", to)
        .order("created_at", { ascending: false }),
    ]).then(([logsRes, reqRes]) => {
      if (!active) return;
      if (logsRes.error) {
        setError(humanError(logsRes.error));
      } else {
        setError(null);
        setLogs(
          ((logsRes.data ?? []) as AttendanceLog[]).filter((l) => {
            const d = dayKeyInTz(l.server_timestamp, tz);
            return d >= from && d <= to;
          }),
        );
      }
      if (!reqRes.error) {
        setRequests((reqRes.data ?? []) as AttendanceRequest[]);
      }
      setLoading(false);
    });

    return () => {
      active = false;
    };
  }, [month, profile, tz]);

  const dayEntries = useMemo(() => {
    const logsByDay = new Map<string, AttendanceLog[]>();
    for (const l of logs) {
      const d = dayKeyInTz(l.server_timestamp, tz);
      if (!d) continue;
      const arr = logsByDay.get(d) ?? [];
      arr.push(l);
      logsByDay.set(d, arr);
    }

    const reqsByDay = new Map<string, AttendanceRequest[]>();
    for (const r of requests) {
      const d = String(r.target_date).slice(0, 10);
      const arr = reqsByDay.get(d) ?? [];
      arr.push(r);
      reqsByDay.set(d, arr);
    }

    const allDays = Array.from(new Set([...logsByDay.keys(), ...reqsByDay.keys()])).sort((a, b) =>
      b.localeCompare(a),
    );

    return allDays.map((day) => {
      const dayLogs = logsByDay.get(day) ?? [];
      const dayReqs = reqsByDay.get(day) ?? [];
      const firstInLog = dayLogs.find((l) => l.event_type === "check_in");
      const lastOutLog = [...dayLogs].reverse().find((l) => l.event_type === "check_out");
      const hasManual = dayLogs.some((l) => l.is_manual);

      const firstInStr = firstInLog ? formatTime(firstInLog.server_timestamp, tz) : null;
      const lastOutStr = lastOutLog ? formatTime(lastOutLog.server_timestamp, tz) : null;
      const lateMins =
        firstInStr && firstInStr !== "—" ? Math.max(0, parseHhMm(firstInStr) - startMins) : 0;

      let timesText = "Не было в школе";
      if (firstInStr && lastOutStr) timesText = `${firstInStr} – ${lastOutStr}`;
      else if (firstInStr) timesText = `Приход ${firstInStr}`;

      let statusLabel = "Отсутствие";
      let statusClass = "badge neutral";
      if (firstInLog) {
        if (hasManual && lateMins === 0) {
          statusLabel = "Вручную";
          statusClass = "badge info";
        } else if (lateMins > 0) {
          statusLabel = `Опоздание ${lateMins} мин`;
          statusClass = "badge late";
        } else {
          statusLabel = "Вовремя";
          statusClass = "badge ok";
        }
      }

      const mainReq = dayReqs[0] ?? null;
      const canExplain = Boolean(firstInLog && lateMins > 0 && !mainReq);

      return {
        day,
        timesText,
        statusLabel,
        statusClass,
        firstInStr,
        lateMins,
        onTime: Boolean(firstInLog && lateMins === 0),
        hadPresence: Boolean(firstInLog),
        mainReq,
        canExplain,
      };
    });
  }, [logs, requests, tz, startMins]);

  const presentDays = dayEntries.filter((d) => d.hadPresence).length;
  const onTimeDays = dayEntries.filter((d) => d.onTime).length;
  const pendingCount = requests.filter((r) => r.status === "pending").length;

  return (
    <div className="cg-teacher-sub-bg cg-safe-pt flex min-h-[100dvh] flex-col px-5 pb-32">
      {/* Header on Blue Gradient (08-history) */}
      <div className="flex items-end justify-between gap-3">
        <div className="flex flex-col gap-1">
          <div className="flex items-center gap-2">
            <span className="text-[15px] text-[#DCE5FF]">{formatMonthTitle(month)}</span>
            <input
              type="month"
              aria-label="Выбрать месяц"
              value={month}
              max={currentMonth}
              onChange={(e) => {
                if (e.target.value) setMonth(e.target.value);
              }}
              className="h-7 w-[112px] rounded-full border-white/25 bg-white/15 px-2.5 py-0 text-[12px] font-medium text-white [color-scheme:dark]"
            />
          </div>
          <h1 className="m-0 text-[34px] font-bold leading-tight tracking-[-0.02em] text-white">
            История
          </h1>
        </div>
        <span className="inline-flex h-9 shrink-0 items-center rounded-full bg-white/20 px-3.5 text-[14px] font-semibold text-white">
          {presentDays > 0 ? `${onTimeDays} из ${presentDays} вовремя` : "Нет отметок"}
        </span>
      </div>

      {/* Floating Request Summary Card */}
      <div className="mt-5 flex items-center gap-3 rounded-[20px] bg-white px-4 py-3.5 shadow-[0_10px_26px_rgba(16,35,120,0.14)] dark:border dark:border-slate-800 dark:bg-[#0e172c]">
        <span
          className={`h-2.5 w-2.5 shrink-0 rounded-full ${
            pendingCount > 0
              ? "bg-[#2D5BEF] shadow-[0_0_0_5px_rgba(45,91,239,0.15)]"
              : "bg-[#1F9D5B] shadow-[0_0_0_5px_rgba(31,157,91,0.15)]"
          }`}
        />
        <span className="flex-1 text-[14px] leading-snug text-[#111318] dark:text-white">
          {pendingCount > 0
            ? `${pendingCount} ${pendingCount === 1 ? "заявка" : "заявки"} на рассмотрении`
            : "Новых заявок на рассмотрении нет"}
        </span>
        <Link
          to="/absence"
          className="whitespace-nowrap text-[14px] font-semibold text-[#2D5BEF] no-underline hover:underline dark:text-blue-400"
        >
          Предупредить
        </Link>
      </div>

      {error && <div className="error mt-4">{error}</div>}

      {/* Daily Rows */}
      <div className="mt-4 flex flex-col rounded-[24px] bg-white px-4 py-1 shadow-[0_6px_22px_rgba(16,35,120,0.06)] dark:border dark:border-slate-800 dark:bg-[#0e172c]">
        {loading ? (
          <div className="flex items-center justify-center gap-2 py-12 text-[14px] text-[#5A606C]">
            <Loader2 className="h-5 w-5 animate-spin text-[#2D5BEF]" />
            <span>Загрузка истории…</span>
          </div>
        ) : dayEntries.length === 0 ? (
          <div className="py-12 text-center text-[15px] text-[#5A606C] dark:text-slate-400">
            За {formatMonthTitle(month).toLowerCase()} записей пока нет
          </div>
        ) : (
          dayEntries.map((d) => {
            const req = d.mainReq;
            const reqTone =
              req?.status === "approved"
                ? "bg-[#F6FAF7] dark:bg-emerald-950/30"
                : req?.status === "rejected"
                  ? "bg-[#FFF7F7] dark:bg-rose-950/30"
                  : "bg-[#F5F7FF] dark:bg-blue-950/30";
            const reqChipCls =
              req?.status === "approved"
                ? "badge ok"
                : req?.status === "rejected"
                  ? "badge err"
                  : "badge info";
            const reqStatusTxt =
              req?.status === "approved"
                ? req.request_type === "manual_checkin"
                  ? "Подтверждено"
                  : req.request_type === "absence_notice"
                    ? "Согласовано"
                    : "Принято"
                : req?.status === "rejected"
                  ? "Отклонено"
                  : "На рассмотрении";

            return (
              <div
                key={d.day}
                className="flex flex-col gap-2 border-b border-[#EEF0F4] py-3.5 last:border-b-0 dark:border-slate-800"
              >
                <div className="flex items-center justify-between gap-2.5">
                  <div className="flex flex-col gap-0.5">
                    <span className="text-[16px] font-semibold text-[#111318] dark:text-white">
                      {formatDayHeading(d.day)}
                    </span>
                    <span className="text-[14px] text-[#5A606C] tabular-nums dark:text-slate-400">
                      {d.timesText}
                    </span>
                  </div>
                  <span className={d.statusClass}>{d.statusLabel}</span>
                </div>

                {req && (
                  <div className={`flex flex-col gap-1.5 rounded-[14px] px-3 py-2.5 ${reqTone}`}>
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[14px] text-[#3A3F4B] dark:text-slate-200">
                        {req.request_type === "late_reason"
                          ? `Причина: ${req.reason}`
                          : req.request_type === "absence_notice"
                            ? `${req.sub_kind === "later" ? "Приду позже" : "Отсутствие"}: ${req.reason}`
                            : req.reason}
                      </span>
                      <span className={reqChipCls}>{reqStatusTxt}</span>
                    </div>
                    {req.admin_comment && (
                      <span className="text-[13px] leading-snug text-[#3A3F4B] dark:text-slate-300">
                        Администратор: «{req.admin_comment}»
                      </span>
                    )}
                    {req.status === "rejected" && (
                      <Link
                        to={`/late-reason?date=${encodeURIComponent(d.day)}&time=${encodeURIComponent(d.firstInStr || "")}&late=${d.lateMins}`}
                        className="text-[13px] font-semibold text-[#2D5BEF] no-underline hover:underline dark:text-blue-400"
                      >
                        Указать причину ещё раз →
                      </Link>
                    )}
                  </div>
                )}

                {d.canExplain && (
                  <Link
                    to={`/late-reason?date=${encodeURIComponent(d.day)}&time=${encodeURIComponent(d.firstInStr || "")}&late=${d.lateMins}`}
                    className="inline-flex h-10 self-start items-center rounded-[12px] bg-[#EEF2FE] px-3.5 text-[14px] font-semibold text-[#2D5BEF] no-underline hover:bg-[#E1E8FD] dark:bg-blue-950/50 dark:text-blue-300"
                  >
                    Указать причину
                  </Link>
                )}
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
