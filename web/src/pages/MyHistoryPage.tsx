import { useEffect, useMemo, useState } from "react";
import { CalendarDays, Clock, Edit3, Loader2, LogIn, LogOut, Timer } from "lucide-react";
import { useAuth } from "../auth";
import { MagicKpiCard, PageTransition } from "../components/ui";
import { supabase } from "../supabase";
import type { AttendanceLog } from "../types";
import { formatMinutes, formatTime, humanError, monthBounds, todayInTz } from "../utils";

export default function MyHistoryPage() {
  const { profile, school } = useAuth();
  const tz = school!.timezone;
  const currentMonth = todayInTz(tz).slice(0, 7);

  const [month, setMonth] = useState(currentMonth);
  const [logs, setLogs] = useState<AttendanceLog[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setLoading(true);
    const { from, to } = monthBounds(month);
    const fromBound = new Date(`${from}T00:00:00Z`);
    fromBound.setUTCDate(fromBound.getUTCDate() - 1);
    const toBound = new Date(`${to}T23:59:59Z`);
    toBound.setUTCDate(toBound.getUTCDate() + 1);

    supabase
      .from("attendance_logs")
      .select("*")
      .eq("user_id", profile!.id)
      .eq("is_annulled", false)
      .gte("server_timestamp", fromBound.toISOString())
      .lte("server_timestamp", toBound.toISOString())
      .order("server_timestamp", { ascending: true })
      .then(({ data, error }) => {
        if (error) setError(humanError(error));
        else {
          setError(null);
          const dayFmt = new Intl.DateTimeFormat("en-CA", {
            timeZone: tz,
            year: "numeric",
            month: "2-digit",
            day: "2-digit",
          });
          setLogs(
            ((data ?? []) as AttendanceLog[]).filter((l) => {
              const d = dayFmt.format(new Date(l.server_timestamp));
              return d >= from && d <= to;
            }),
          );
        }
        setLoading(false);
      });
  }, [month, profile, tz]);

  const byDay = useMemo(() => {
    const dayFmt = new Intl.DateTimeFormat("en-CA", {
      timeZone: tz,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    });
    const map = new Map<string, AttendanceLog[]>();
    for (const l of logs) {
      const d = dayFmt.format(new Date(l.server_timestamp));
      const arr = map.get(d) ?? [];
      arr.push(l);
      map.set(d, arr);
    }
    return Array.from(map.entries()).sort((a, b) => b[0].localeCompare(a[0]));
  }, [logs, tz]);

  const totalMinutes = useMemo(() => {
    let mins = 0;
    for (const [, dayLogs] of byDay) {
      let openIn: number | null = null;
      for (const l of dayLogs) {
        if (l.event_type === "check_in") openIn = new Date(l.server_timestamp).getTime();
        else if (openIn !== null) {
          mins += Math.round((new Date(l.server_timestamp).getTime() - openIn) / 60000);
          openIn = null;
        }
      }
    }
    return mins;
  }, [byDay]);

  const avgMinutes = byDay.length > 0 ? Math.round(totalMinutes / byDay.length) : 0;

  return (
    <PageTransition>
      <div className="page-header">
        <div>
          <h1>Моя посещаемость</h1>
          <div className="muted small mt-0.5">Личный табель приходов и уходов за месяц</div>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        <MagicKpiCard
          label="Отработано за месяц"
          value={`${formatMinutes(totalMinutes)} ч`}
          icon={<Clock className="h-4 w-4" />}
          tone="emerald"
        />
        <MagicKpiCard
          label="Рабочих дней"
          value={byDay.length}
          icon={<CalendarDays className="h-4 w-4" />}
          tone="neutral"
        />
        <div className="col-span-2 sm:col-span-1">
          <MagicKpiCard
            label="В среднем за день"
            value={`${formatMinutes(avgMinutes)} ч`}
            icon={<Timer className="h-4 w-4" />}
            tone="amber"
          />
        </div>
      </div>

      <div className="toolbar">
        <label>
          Месяц
          <input type="month" value={month} max={currentMonth} onChange={(e) => setMonth(e.target.value)} />
        </label>
      </div>

      {error && <div className="error">{error}</div>}

      {loading ? (
        <div className="card flex items-center justify-center gap-2 py-10 text-sm text-slate-500 dark:text-slate-400">
          <Loader2 className="h-4 w-4 animate-spin" />
          <span>Загрузка…</span>
        </div>
      ) : byDay.length === 0 ? (
        <div className="card py-10 text-center text-sm text-slate-500 dark:text-slate-400">
          За этот месяц отметок нет
        </div>
      ) : (
        <>
          {/* Мобильный список */}
          <div className="grid gap-2.5 md:hidden">
            {byDay.map(([day, dayLogs]) => {
              let mins = 0;
              let openIn: number | null = null;
              for (const l of dayLogs) {
                if (l.event_type === "check_in") openIn = new Date(l.server_timestamp).getTime();
                else if (openIn !== null) {
                  mins += Math.round((new Date(l.server_timestamp).getTime() - openIn) / 60000);
                  openIn = null;
                }
              }
              return (
                <div key={day} className="card space-y-2.5 p-4">
                  <div className="flex items-center justify-between gap-2">
                    <strong className="tabular-nums text-slate-900 dark:text-white">
                      {day.split("-").reverse().join(".")}
                    </strong>
                    <strong className="tabular-nums text-emerald-700 dark:text-emerald-300">
                      {formatMinutes(mins)} ч
                    </strong>
                  </div>
                  <div className="actions">
                    {dayLogs.map((l) => (
                      <span
                        key={l.id}
                        className={`badge ${l.is_manual ? "manual" : l.event_type === "check_in" ? "ok" : "neutral"}`}
                        title={l.is_manual ? `Исправлено завучем: ${l.edit_reason ?? ""}` : undefined}
                      >
                        {l.event_type === "check_in" ? <LogIn className="h-3 w-3" /> : <LogOut className="h-3 w-3" />}
                        {l.event_type === "check_in" ? "Приход" : "Уход"} {formatTime(l.server_timestamp, tz)}
                        {l.is_manual && <Edit3 className="h-3 w-3" />}
                      </span>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>

          {/* Десктопная таблица */}
          <div className="table-wrap hidden md:block">
            <table>
              <thead>
                <tr>
                  <th>Дата</th>
                  <th>Отметки</th>
                  <th>Отработано</th>
                </tr>
              </thead>
              <tbody>
                {byDay.map(([day, dayLogs]) => {
                  let mins = 0;
                  let openIn: number | null = null;
                  for (const l of dayLogs) {
                    if (l.event_type === "check_in") openIn = new Date(l.server_timestamp).getTime();
                    else if (openIn !== null) {
                      mins += Math.round((new Date(l.server_timestamp).getTime() - openIn) / 60000);
                      openIn = null;
                    }
                  }
                  return (
                    <tr key={day}>
                      <td className="tabular-nums">
                        <strong>{day.split("-").reverse().join(".")}</strong>
                      </td>
                      <td>
                        <div className="actions">
                          {dayLogs.map((l) => (
                            <span
                              key={l.id}
                              className={`badge ${l.is_manual ? "manual" : l.event_type === "check_in" ? "ok" : "neutral"}`}
                              title={l.is_manual ? `Исправлено завучем: ${l.edit_reason ?? ""}` : undefined}
                            >
                              {l.event_type === "check_in" ? (
                                <LogIn className="h-3 w-3" />
                              ) : (
                                <LogOut className="h-3 w-3" />
                              )}
                              {l.event_type === "check_in" ? "Приход" : "Уход"} {formatTime(l.server_timestamp, tz)}
                              {l.is_manual && <Edit3 className="h-3 w-3" />}
                            </span>
                          ))}
                        </div>
                      </td>
                      <td className="tabular-nums">
                        <strong>{formatMinutes(mins)}</strong>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </>
      )}
    </PageTransition>
  );
}
