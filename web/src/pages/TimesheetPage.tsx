import { useCallback, useEffect, useMemo, useState } from "react";
import { motion } from "framer-motion";
import {
  Ban,
  Calendar,
  ChevronLeft,
  ChevronRight,
  Edit3,
  FileSpreadsheet,
  LayoutGrid,
  List,
  Loader2,
  Plus,
  Printer,
  X,
} from "lucide-react";
import { useAuth } from "../auth";
import { HistoryModal, LogEditModal, type EditModalMode } from "../components/LogAuditModal";
import { Avatar } from "../components/ui";
import { supabase } from "../supabase";
import type { AttendanceLog, Profile, TimesheetRow } from "../types";
import {
  dayKeyInTz,
  daysBetween,
  formatMinutes,
  formatTime,
  humanError,
  monthBounds,
  sanitizeSpreadsheetCell,
  todayInTz,
} from "../utils";

type PeriodKind = "day" | "week" | "month";

function addDaysIso(isoDate: string, delta: number): string {
  const [y, m, d] = isoDate.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + delta));
  return dt.toISOString().slice(0, 10);
}

function getMondayOfWeek(isoDate: string): string {
  const [y, m, d] = isoDate.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  const day = dt.getUTCDay(); // 0=Sun..6=Sat
  const diff = day === 0 ? -6 : 1 - day;
  dt.setUTCDate(dt.getUTCDate() + diff);
  return dt.toISOString().slice(0, 10);
}

function addMonthsYm(ym: string, delta: number): string {
  const [y, m] = ym.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1 + delta, 1));
  return `${dt.getUTCFullYear()}-${String(dt.getUTCMonth() + 1).padStart(2, "0")}`;
}

function isWeekend(isoDate: string): boolean {
  const [y, m, d] = isoDate.split("-").map(Number);
  const dow = new Date(Date.UTC(y, m - 1, d)).getUTCDay();
  return dow === 0 || dow === 6;
}

function parseHhMm(hhmm: string): number {
  const [h, m] = hhmm.slice(0, 5).split(":").map(Number);
  if (!Number.isFinite(h) || !Number.isFinite(m)) return 8 * 60 + 15;
  return h * 60 + m;
}

function formatDayShort(isoDate: string, showWeekday: boolean): string {
  const [y, m, d] = isoDate.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  if (showWeekday) {
    const wd = dt.toLocaleDateString("ru-RU", { weekday: "short", timeZone: "UTC" });
    return `${wd.charAt(0).toUpperCase() + wd.slice(1)} ${d}`;
  }
  return String(d);
}

function formatDayFull(isoDate: string): string {
  const [y, m, d] = isoDate.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  const wd = dt.toLocaleDateString("ru-RU", { weekday: "long", timeZone: "UTC" });
  const dm = dt.toLocaleDateString("ru-RU", { day: "numeric", month: "long", timeZone: "UTC" });
  return `${wd.charAt(0).toUpperCase() + wd.slice(1)}, ${dm}`;
}

function formatRangeLabel(period: PeriodKind, from: string, to: string): string {
  if (period === "day") return formatDayFull(from);
  if (period === "month") {
    const [y, m] = from.split("-").map(Number);
    const dt = new Date(Date.UTC(y, m - 1, 1));
    const s = dt.toLocaleDateString("ru-RU", { month: "long", year: "numeric", timeZone: "UTC" });
    return s.charAt(0).toUpperCase() + s.slice(1).replace(/\s*г\.?$/, "");
  }
  const [y1, m1, d1] = from.split("-").map(Number);
  const [y2, m2, d2] = to.split("-").map(Number);
  const dt1 = new Date(Date.UTC(y1, m1 - 1, d1));
  const dt2 = new Date(Date.UTC(y2, m2 - 1, d2));
  return `${dt1.toLocaleDateString("ru-RU", { day: "numeric", month: "short", timeZone: "UTC" })} – ${dt2.toLocaleDateString("ru-RU", { day: "numeric", month: "short", timeZone: "UTC" })}`;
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

export default function TimesheetPage() {
  const { profile, school } = useAuth();
  const isDev = profile?.role === "developer";
  const s = school!;
  const tz = s.timezone;
  const today = todayInTz(tz);
  const startMins = parseHhMm(s.work_start_time);

  const [period, setPeriod] = useState<PeriodKind>("week");
  const [anchorDate, setAnchorDate] = useState(today);
  const [tableFilter, setTableFilter] = useState<"all" | "issues">("all");
  const [tableMode, setTableMode] = useState<"summary" | "matrix">("summary");
  const [pickedDay, setPickedDay] = useState<string | null>(null);

  const [staff, setStaff] = useState<Profile[]>([]);
  const [rows, setRows] = useState<TimesheetRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [exporting, setExporting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [cellModal, setCellModal] = useState<{ user: Profile; day: string; logs: AttendanceLog[] } | null>(null);
  const [cellLoading, setCellLoading] = useState(false);
  const [editMode, setEditMode] = useState<EditModalMode | null>(null);
  const [historyLog, setHistoryLog] = useState<AttendanceLog | null>(null);

  const { from, to } = useMemo(() => {
    if (period === "day") return { from: anchorDate, to: anchorDate };
    if (period === "week") {
      const mon = getMondayOfWeek(anchorDate);
      return { from: mon, to: addDaysIso(mon, 4) }; // Mon–Fri work week
    }
    const b = monthBounds(anchorDate.slice(0, 7));
    return { from: b.from, to: b.to };
  }, [period, anchorDate]);

  const staffMap = useMemo(() => Object.fromEntries(staff.map((u) => [u.id, u])), [staff]);

  useEffect(() => {
    supabase
      .from("users")
      .select("*")
      .order("full_name")
      .then(({ data }) => {
        if (data) setStaff(data as Profile[]);
      });
  }, []);

  const load = useCallback(async () => {
    setLoading(true);
    const { data, error } = await supabase.rpc("get_timesheet", {
      p_from: from,
      p_to: to,
      p_user_id: null,
    });
    if (error) setError(humanError(error));
    else {
      setError(null);
      setRows((data ?? []) as TimesheetRow[]);
    }
    setLoading(false);
  }, [from, to]);

  useEffect(() => {
    void load();
  }, [load]);

  const allDays = useMemo(() => daysBetween(from, to), [from, to]);
  const workDays = useMemo(() => {
    const pastOrToday = allDays.filter((d) => d <= today);
    const nonWeekend = pastOrToday.filter((d) => !isWeekend(d));
    if (nonWeekend.length > 0) return nonWeekend;
    const allNonWeekend = allDays.filter((d) => !isWeekend(d));
    return allNonWeekend.length > 0 ? allNonWeekend : allDays;
  }, [allDays, today]);

  const displayedUsers = useMemo(() => {
    const withLogs = new Set(rows.map((r) => r.user_id));
    return staff.filter((u) => u.is_active || withLogs.has(u.id));
  }, [staff, rows]);

  const byUserDay = useMemo(() => {
    const map = new Map<string, TimesheetRow>();
    for (const r of rows) {
      map.set(`${r.user_id}:${String(r.work_date).slice(0, 10)}`, r);
    }
    return map;
  }, [rows]);

  // Day-by-day stacked bar stats
  const dayStats = useMemo(() => {
    const totalStaff = Math.max(displayedUsers.length, 1);
    return workDays.map((day) => {
      let onTime = 0;
      let late = 0;
      let absent = 0;
      const lateList: { name: string; info: string }[] = [];
      const absentList: { name: string; info: string }[] = [];

      for (const u of displayedUsers) {
        const r = byUserDay.get(`${u.id}:${day}`);
        if (!r || !r.first_in) {
          absent++;
          absentList.push({ name: u.full_name, info: "без отметки" });
        } else {
          const hhmm = formatTime(r.first_in, tz);
          const diff = hhmm !== "—" ? parseHhMm(hhmm) - startMins : 0;
          if (diff > 0) {
            late++;
            lateList.push({ name: u.full_name, info: `+${diff} мин` });
          } else {
            onTime++;
          }
        }
      }

      return {
        day,
        totalStaff,
        onTime,
        late,
        absent,
        lateList,
        absentList,
      };
    });
  }, [workDays, displayedUsers, byUserDay, tz, startMins]);

  // Auto-pick the day with most issues (or last day) when period changes
  const selectedDayStat = useMemo(() => {
    if (dayStats.length === 0) return null;
    const found = pickedDay ? dayStats.find((d) => d.day === pickedDay) : null;
    if (found) return found;
    let worst = dayStats[dayStats.length - 1];
    for (const d of dayStats) {
      if (d.late + d.absent > worst.late + worst.absent) worst = d;
    }
    return worst;
  }, [dayStats, pickedDay]);

  // Teacher summary rows (sorted with problematic teachers first, matching 01-reports)
  const teacherSummary = useMemo(() => {
    const dayCount = Math.max(workDays.length, 1);
    return displayedUsers
      .map((u) => {
        let present = 0;
        let late = 0;
        let absent = 0;
        let totalWorked = 0;
        const arrivalMins: number[] = [];

        for (const d of workDays) {
          const r = byUserDay.get(`${u.id}:${d}`);
          if (r && r.first_in) {
            present++;
            totalWorked += r.worked_minutes;
            const hhmm = formatTime(r.first_in, tz);
            if (hhmm !== "—") {
              const mins = parseHhMm(hhmm);
              arrivalMins.push(mins);
              if (mins > startMins) late++;
            }
          } else {
            absent++;
          }
        }

        const avgMins =
          arrivalMins.length > 0
            ? Math.round(arrivalMins.reduce((a, b) => a + b, 0) / arrivalMins.length)
            : null;
        const avgArrival =
          avgMins !== null
            ? `${String(Math.floor(avgMins / 60)).padStart(2, "0")}:${String(avgMins % 60).padStart(2, "0")}`
            : "—";

        const pct = Math.round((present / dayCount) * 100);
        const status =
          absent > 0
            ? { label: "Есть пропуски", cls: "badge err" }
            : late >= (period === "week" ? 3 : 5)
              ? { label: "Часто опаздывает", cls: "badge late" }
              : late > 0
                ? { label: "Иногда опаздывает", cls: "badge neutral" }
                : { label: "Без замечаний", cls: "badge ok" };

        return {
          user: u,
          present,
          dayCount,
          pct,
          late,
          absent,
          avgArrival,
          totalWorked,
          status,
          hasIssue: absent > 0 || late > 0,
        };
      })
      .sort((a, b) => b.absent - a.absent || b.late - a.late || a.user.full_name.localeCompare(b.user.full_name));
  }, [displayedUsers, workDays, byUserDay, tz, startMins, period]);

  const issuesCount = teacherSummary.filter((t) => t.hasIssue).length;
  const visibleSummary =
    tableFilter === "issues" ? teacherSummary.filter((t) => t.hasIssue) : teacherSummary;

  // Hero 4 KPIs
  const kpis = useMemo(() => {
    const totalSlots = Math.max(displayedUsers.length * Math.max(workDays.length, 1), 1);
    const totalAbsent = dayStats.reduce((sum, d) => sum + d.absent, 0);
    const totalLate = dayStats.reduce((sum, d) => sum + d.late, 0);
    const attendPct = Math.max(0, Math.round((1 - totalAbsent / totalSlots) * 100));
    const lateTeachers = teacherSummary.filter((t) => t.late > 0).length;

    const allArrivalMins: number[] = [];
    for (const r of rows) {
      if (r.first_in) {
        const hhmm = formatTime(r.first_in, tz);
        if (hhmm !== "—") allArrivalMins.push(parseHhMm(hhmm));
      }
    }
    const avgMin =
      allArrivalMins.length > 0
        ? Math.round(allArrivalMins.reduce((a, b) => a + b, 0) / allArrivalMins.length)
        : null;
    const avgStr =
      avgMin !== null
        ? `${String(Math.floor(avgMin / 60)).padStart(2, "0")}:${String(avgMin % 60).padStart(2, "0")}`
        : "—";

    return [
      { label: "Посещаемость", value: `${attendPct}%`, note: `${workDays.length} раб. дн.` },
      { label: "Опоздания", value: String(totalLate), note: `у ${lateTeachers} учителей` },
      { label: "Пропуски", value: String(totalAbsent), note: `из ${totalSlots} смен` },
      { label: "Средний приход", value: avgStr, note: `начало в ${s.work_start_time.slice(0, 5)}` },
    ];
  }, [displayedUsers.length, workDays.length, dayStats, teacherSummary, rows, tz, s.work_start_time]);

  function shiftPeriod(dir: -1 | 1) {
    setPickedDay(null);
    if (period === "day") setAnchorDate((d) => addDaysIso(d, dir));
    else if (period === "week") setAnchorDate((d) => addDaysIso(d, dir * 7));
    else setAnchorDate((d) => `${addMonthsYm(d.slice(0, 7), dir)}-01`);
  }

  async function openCell(user: Profile, day: string) {
    setCellLoading(true);
    setCellModal({ user, day, logs: [] });
    const d0 = new Date(`${day}T00:00:00Z`);
    d0.setUTCDate(d0.getUTCDate() - 1);
    const d1 = new Date(`${day}T23:59:59Z`);
    d1.setUTCDate(d1.getUTCDate() + 1);

    const { data } = await supabase
      .from("attendance_logs")
      .select("*")
      .eq("user_id", user.id)
      .gte("server_timestamp", d0.toISOString())
      .lte("server_timestamp", d1.toISOString())
      .order("server_timestamp", { ascending: true });

    const dayLogs = ((data ?? []) as AttendanceLog[]).filter((l) => dayKeyInTz(l.server_timestamp, tz) === day);
    setCellModal({ user, day, logs: dayLogs });
    setCellLoading(false);
  }

  async function exportXlsx() {
    setExporting(true);
    try {
      const { default: ExcelJS } = await import("exceljs");
      const wb = new ExcelJS.Workbook();
      wb.creator = "Я Здесь";

      const ws = wb.addWorksheet("Сводный отчёт");
      ws.addRow([sanitizeSpreadsheetCell(`${s.name} — Отчёт посещаемости (${from} — ${to})`)]);
      ws.getRow(1).font = { bold: true, size: 13 };
      ws.addRow([]);

      const header = ["Сотрудник", ...allDays.map((d) => `${d.slice(8, 10)}.${d.slice(5, 7)}`), "Дней", "Итого (ч:м)", "Итого (ч)"];
      const hRow = ws.addRow(header);
      hRow.font = { bold: true };
      hRow.eachCell((c) => {
        c.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFEEF2FE" } };
        c.border = { bottom: { style: "thin", color: { argb: "FFDDE1E8" } } };
      });

      for (const u of displayedUsers) {
        let totalMin = 0;
        let workedDays = 0;
        const cells = allDays.map((d) => {
          const r = byUserDay.get(`${u.id}:${d}`);
          if (!r) return "";
          if (r.worked_minutes > 0 || r.first_in) workedDays++;
          totalMin += r.worked_minutes;
          return formatMinutes(r.worked_minutes) + (r.has_manual ? " *" : "");
        });
        ws.addRow([
          sanitizeSpreadsheetCell(u.full_name),
          ...cells,
          workedDays,
          formatMinutes(totalMin),
          Number((totalMin / 60).toFixed(2)),
        ]);
      }

      ws.getColumn(1).width = 30;
      for (let i = 2; i <= allDays.length + 1; i++) ws.getColumn(i).width = 7;

      const ws2 = wb.addWorksheet("Детализация");
      const h2 = ws2.addRow(["Сотрудник", "Дата", "Первый приход", "Последний уход", "Отработано", "Ручная правка"]);
      h2.font = { bold: true };
      for (const r of rows) {
        ws2.addRow([
          sanitizeSpreadsheetCell(r.full_name),
          String(r.work_date).slice(0, 10).split("-").reverse().join("."),
          formatTime(r.first_in, tz),
          formatTime(r.last_out, tz),
          formatMinutes(r.worked_minutes),
          r.has_manual ? "Да" : "Нет",
        ]);
      }
      ws2.columns.forEach((col) => {
        col.width = 22;
      });

      const buf = await wb.xlsx.writeBuffer();
      const blob = new Blob([buf], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `ya_zdes_report_${from}_${to}.xlsx`;
      a.click();
      URL.revokeObjectURL(url);
    } finally {
      setExporting(false);
    }
  }

  return (
    <div className="flex flex-col gap-6">
      {/* Top Hero Header & Controls (01-reports) */}
      <section className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="m-0 text-[34px] font-bold leading-tight tracking-[-0.03em] text-white sm:text-[40px]">
            Отчёты
          </h1>
          <div className="mt-1 text-[15px] text-[#DCE5FF]">
            {s.name} · {formatRangeLabel(period, from, to)}
          </div>
        </div>

        <div className="no-print flex flex-wrap items-center gap-2.5">
          {/* Period Tabs */}
          <div className="flex items-center gap-1 rounded-full bg-white/15 p-1 backdrop-blur-sm">
            {(
              [
                ["day", "День"],
                ["week", "Неделя"],
                ["month", "Месяц"],
              ] as const
            ).map(([id, label]) => (
              <button
                key={id}
                type="button"
                onClick={() => {
                  setPeriod(id);
                  setPickedDay(null);
                }}
                className={
                  period === id
                    ? "sm h-9 rounded-full border-0 bg-white px-4 text-[14px] font-semibold text-[#111318] shadow-sm hover:bg-white"
                    : "sm h-9 rounded-full border-0 bg-transparent px-4 text-[14px] font-medium text-white hover:bg-white/15"
                }
              >
                {label}
              </button>
            ))}
          </div>

          {/* Period prev / next (high contrast on both blue gradient & wrapped white mobile) */}
          <div className="flex items-center gap-1 rounded-full bg-white p-1 text-[#111318] shadow-sm dark:bg-slate-800 dark:text-white">
            <button
              type="button"
              onClick={() => shiftPeriod(-1)}
              aria-label="Предыдущий период"
              className="sm flex h-9 w-9 items-center justify-center rounded-full border-0 bg-transparent p-0 text-[#111318] hover:bg-[#F1F2F5] dark:text-white dark:hover:bg-slate-700"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <span className="whitespace-nowrap px-2 text-[14px] font-semibold">
              {formatRangeLabel(period, from, to)}
            </span>
            <button
              type="button"
              onClick={() => shiftPeriod(1)}
              aria-label="Следующий период"
              className="sm flex h-9 w-9 items-center justify-center rounded-full border-0 bg-transparent p-0 text-[#111318] hover:bg-[#F1F2F5] dark:text-white dark:hover:bg-slate-700"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>

          <button
            type="button"
            disabled={loading || exporting}
            onClick={() => void exportXlsx()}
            className="h-11 rounded-[14px] border border-[#EEF0F4] bg-white px-4 text-[14px] font-semibold text-[#111318] shadow-sm hover:bg-[#F5F7FB] dark:border-slate-700 dark:bg-slate-800 dark:text-white"
          >
            {exporting ? <Loader2 className="h-4 w-4 animate-spin" /> : <FileSpreadsheet className="h-4 w-4 text-[#1F9D5B]" />}
            Скачать Excel
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="h-11 rounded-[14px] border border-[#EEF0F4] bg-white px-3.5 text-[14px] font-semibold text-[#111318] shadow-sm hover:bg-[#F5F7FB] dark:border-slate-700 dark:bg-slate-800 dark:text-white"
          >
            <Printer className="h-4 w-4 text-[#2D5BEF]" />
            PDF
          </button>
        </div>
      </section>

      {/* 4 Hero KPI Cards (01-reports) */}
      <section className="grid grid-cols-2 gap-3.5 lg:grid-cols-4">
        {kpis.map((k) => (
          <div key={k.label} className="cg-card p-5">
            <div className="text-[14px] font-medium text-[#5A606C] dark:text-slate-400">{k.label}</div>
            <div className="mt-1.5 text-[34px] font-bold leading-none tracking-[-0.03em] text-[#111318] tabular-nums dark:text-white">
              {k.value}
            </div>
            <div className="mt-2 text-[13px] text-[#5A606C] dark:text-slate-400">{k.note}</div>
          </div>
        ))}
      </section>

      {error && <div className="error">{error}</div>}

      {/* Period Stacked Bar Chart + Selected Day Sidebar (for Week & Month) */}
      {period !== "day" && (
        <div className="grid grid-cols-1 items-stretch gap-5 lg:grid-cols-12">
          {/* Chart Card */}
          <section className="cg-card flex flex-col justify-between p-5 lg:col-span-8">
            <div className="flex flex-wrap items-center justify-between gap-2 pb-4">
              <div>
                <h2 className="m-0 text-[19px] font-bold text-[#111318] dark:text-white">
                  Посещаемость по дням
                </h2>
                <div className="mt-0.5 text-[13px] text-[#5A606C] dark:text-slate-400">
                  Нажмите на столбик, чтобы увидеть опоздавших и отсутствующих
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-3 text-[13px] text-[#5A606C] dark:text-slate-400">
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-full bg-[#1F9D5B]" />
                  Вовремя
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-full bg-[#F2A516]" />
                  Опоздали
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-full bg-[#D9DDE5]" />
                  Не пришли
                </span>
              </div>
            </div>

            {loading ? (
              <div className="flex h-[220px] items-center justify-center gap-2 text-[14px] text-[#5A606C]">
                <Loader2 className="h-5 w-5 animate-spin text-[#2D5BEF]" />
                <span>Загрузка графика…</span>
              </div>
            ) : (
              <div className="flex flex-col gap-2">
                <div className="flex h-[200px] items-end gap-2">
                  {dayStats.map((d) => {
                    const isSel = selectedDayStat?.day === d.day;
                    const H = 196;
                    const absH = Math.round((d.absent / d.totalStaff) * H);
                    const lateH = Math.round((d.late / d.totalStaff) * H);
                    const onH = Math.max(0, H - absH - lateH - 4);
                    return (
                      <div key={d.day} className="flex h-full min-w-0 flex-1 justify-center">
                        <button
                          type="button"
                          onClick={() => setPickedDay(d.day)}
                          aria-label={`${formatDayFull(d.day)}: вовремя ${d.onTime}, опоздали ${d.late}, не пришли ${d.absent}`}
                          className={`flex h-full w-full max-w-[68px] flex-col justify-end gap-[2px] rounded-[8px] border-0 bg-transparent p-0 transition hover:bg-transparent ${
                            isSel ? "outline outline-2 outline-offset-2 outline-[#111318] dark:outline-white" : "opacity-65 hover:opacity-90"
                          }`}
                        >
                          {absH > 0 && (
                            <span
                              className="block w-full rounded-t-[4px] bg-[#D9DDE5] dark:bg-slate-600"
                              style={{ height: absH }}
                            />
                          )}
                          {lateH > 0 && (
                            <span
                              className="block w-full bg-[#F2A516]"
                              style={{ height: lateH }}
                            />
                          )}
                          {onH > 0 && (
                            <span
                              className="block w-full rounded-b-[4px] bg-[#1F9D5B]"
                              style={{ height: onH }}
                            />
                          )}
                        </button>
                      </div>
                    );
                  })}
                </div>
                <div className="flex gap-2">
                  {dayStats.map((d) => {
                    const isSel = selectedDayStat?.day === d.day;
                    return (
                      <span
                        key={d.day}
                        className={`min-w-0 flex-1 truncate text-center text-[12px] ${
                          isSel
                            ? "font-bold text-[#111318] dark:text-white"
                            : "text-[#5A606C] dark:text-slate-400"
                        }`}
                      >
                        {formatDayShort(d.day, period === "week")}
                      </span>
                    );
                  })}
                </div>
              </div>
            )}
          </section>

          {/* Selected Day Breakdown Card */}
          <section className="cg-card flex flex-col gap-4 p-5 lg:col-span-4">
            {selectedDayStat ? (
              <>
                <div>
                  <div className="text-[13px] font-semibold uppercase tracking-wide text-[#5A606C] dark:text-slate-400">
                    Детали дня
                  </div>
                  <h3 className="mb-0 mt-1 text-[19px] font-bold text-[#111318] dark:text-white">
                    {formatDayFull(selectedDayStat.day)}
                  </h3>
                </div>

                <div className="grid grid-cols-3 gap-2 text-center">
                  <div className="rounded-[14px] bg-[#EAF6EF] p-2.5 dark:bg-emerald-950/40">
                    <div className="text-[20px] font-bold text-[#14532D] tabular-nums dark:text-emerald-300">
                      {selectedDayStat.onTime}
                    </div>
                    <div className="text-[12px] text-[#14532D]/80 dark:text-emerald-300/80">Вовремя</div>
                  </div>
                  <div className="rounded-[14px] bg-[#FFF4E0] p-2.5 dark:bg-amber-950/40">
                    <div className="text-[20px] font-bold text-[#7A4A00] tabular-nums dark:text-amber-300">
                      {selectedDayStat.late}
                    </div>
                    <div className="text-[12px] text-[#7A4A00]/80 dark:text-amber-300/80">Опоздали</div>
                  </div>
                  <div className="rounded-[14px] bg-[#F1F2F5] p-2.5 dark:bg-slate-800">
                    <div className="text-[20px] font-bold text-[#4A5060] tabular-nums dark:text-slate-200">
                      {selectedDayStat.absent}
                    </div>
                    <div className="text-[12px] text-[#5A606C] dark:text-slate-400">Нет</div>
                  </div>
                </div>

                <div className="space-y-3 text-[14px]">
                  <div>
                    <div className="mb-1.5 text-[13px] font-semibold text-[#7A4A00] dark:text-amber-300">
                      Опоздали
                    </div>
                    {selectedDayStat.lateList.length === 0 ? (
                      <div className="text-[13px] text-[#5A606C]">Никто не опоздал</div>
                    ) : (
                      <div className="space-y-1">
                        {selectedDayStat.lateList.slice(0, 4).map((x) => (
                          <div key={x.name} className="flex items-center justify-between gap-2">
                            <span className="truncate text-[#111318] dark:text-slate-200">{x.name}</span>
                            <span className="shrink-0 font-semibold text-[#7A4A00] tabular-nums dark:text-amber-300">
                              {x.info}
                            </span>
                          </div>
                        ))}
                        {selectedDayStat.lateList.length > 4 && (
                          <div className="text-[12px] text-[#5A606C]">
                            и ещё {selectedDayStat.lateList.length - 4}
                          </div>
                        )}
                      </div>
                    )}
                  </div>

                  <div className="border-t border-[#EEF0F4] pt-2.5 dark:border-slate-800">
                    <div className="mb-1.5 text-[13px] font-semibold text-[#9B2C2C] dark:text-rose-300">
                      Не пришли
                    </div>
                    {selectedDayStat.absentList.length === 0 ? (
                      <div className="text-[13px] text-[#5A606C]">Все на месте</div>
                    ) : (
                      <div className="space-y-1">
                        {selectedDayStat.absentList.slice(0, 4).map((x) => (
                          <div key={x.name} className="flex items-center justify-between gap-2">
                            <span className="truncate text-[#111318] dark:text-slate-200">{x.name}</span>
                            <span className="shrink-0 text-[12px] text-[#5A606C]">{x.info}</span>
                          </div>
                        ))}
                        {selectedDayStat.absentList.length > 4 && (
                          <div className="text-[12px] text-[#5A606C]">
                            и ещё {selectedDayStat.absentList.length - 4}
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              </>
            ) : (
              <div className="my-auto text-center text-[14px] text-[#5A606C]">Нет данных за период</div>
            )}
          </section>
        </div>
      )}

      {/* Teacher Summary Table OR Day-by-Day Audit Matrix */}
      <section className="cg-card overflow-hidden p-5">
        <div className="flex flex-wrap items-center justify-between gap-3 pb-4">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="m-0 text-[20px] font-bold text-[#111318] dark:text-white">
              По учителям
            </h2>
            <div className="no-print flex items-center gap-1 rounded-full bg-[#F1F2F5] p-1 dark:bg-slate-800">
              <button
                type="button"
                onClick={() => setTableFilter("all")}
                className={
                  tableFilter === "all"
                    ? "sm h-8 rounded-full border-0 bg-white px-3 text-[13px] font-semibold text-[#111318] shadow-sm hover:bg-white dark:bg-slate-900 dark:text-white"
                    : "sm h-8 rounded-full border-0 bg-transparent px-3 text-[13px] font-medium text-[#5A606C] dark:text-slate-300"
                }
              >
                Все · {teacherSummary.length}
              </button>
              <button
                type="button"
                onClick={() => setTableFilter("issues")}
                className={
                  tableFilter === "issues"
                    ? "sm h-8 rounded-full border-0 bg-white px-3 text-[13px] font-semibold text-[#111318] shadow-sm hover:bg-white dark:bg-slate-900 dark:text-white"
                    : "sm h-8 rounded-full border-0 bg-transparent px-3 text-[13px] font-medium text-[#5A606C] dark:text-slate-300"
                }
              >
                С замечаниями · {issuesCount}
              </button>
            </div>
          </div>

          <div className="no-print flex items-center gap-1 rounded-full bg-[#F1F2F5] p-1 dark:bg-slate-800">
            <button
              type="button"
              onClick={() => setTableMode("summary")}
              className={
                tableMode === "summary"
                  ? "sm h-8 rounded-full border-0 bg-white px-3 text-[13px] font-semibold text-[#111318] shadow-sm hover:bg-white dark:bg-slate-900 dark:text-white"
                  : "sm h-8 rounded-full border-0 bg-transparent px-3 text-[13px] font-medium text-[#5A606C] dark:text-slate-300"
              }
            >
              <List className="h-3.5 w-3.5" />
              Сводка
            </button>
            <button
              type="button"
              onClick={() => setTableMode("matrix")}
              className={
                tableMode === "matrix"
                  ? "sm h-8 rounded-full border-0 bg-white px-3 text-[13px] font-semibold text-[#111318] shadow-sm hover:bg-white dark:bg-slate-900 dark:text-white"
                  : "sm h-8 rounded-full border-0 bg-transparent px-3 text-[13px] font-medium text-[#5A606C] dark:text-slate-300"
              }
            >
              <LayoutGrid className="h-3.5 w-3.5" />
              Сетка табеля
            </button>
          </div>
        </div>

        {loading ? (
          <div className="flex items-center justify-center gap-2 py-12 text-[14px] text-[#5A606C]">
            <Loader2 className="h-5 w-5 animate-spin text-[#2D5BEF]" />
            <span>Загрузка отчёта…</span>
          </div>
        ) : tableMode === "summary" ? (
          <div className="overflow-x-auto">
            <table>
              <thead>
                <tr>
                  <th>Учитель</th>
                  <th>Посещаемость</th>
                  <th>Опоздания</th>
                  <th>Пропуски</th>
                  <th>Средний приход</th>
                  <th>Статус</th>
                </tr>
              </thead>
              <tbody>
                {visibleSummary.map((row) => (
                  <tr
                    key={row.user.id}
                    className="cursor-pointer"
                    onClick={() => void openCell(row.user, selectedDayStat?.day || from)}
                  >
                    <td>
                      <div className="flex items-center gap-3">
                        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#EEF2FE] text-[12px] font-bold text-[#2D5BEF] dark:bg-blue-950/60 dark:text-blue-300">
                          {initialsOf(row.user.full_name)}
                        </span>
                        <span className="font-semibold text-[#111318] dark:text-white">
                          {row.user.full_name}
                        </span>
                      </div>
                    </td>
                    <td>
                      <div className="flex items-center gap-2.5">
                        <div className="h-2 w-20 overflow-hidden rounded-full bg-[#EEF0F4] dark:bg-slate-800">
                          <span
                            className="block h-full rounded-full"
                            style={{
                              width: `${row.pct}%`,
                              background:
                                row.pct === 100 ? "#1F9D5B" : row.pct >= 90 ? "#F2A516" : "#D64545",
                            }}
                          />
                        </div>
                        <span className="text-[14px] font-medium tabular-nums text-[#111318] dark:text-slate-200">
                          {row.present} из {row.dayCount}
                        </span>
                      </div>
                    </td>
                    <td
                      className={`tabular-nums ${
                        row.late > 0 ? "font-semibold text-[#7A4A00] dark:text-amber-300" : "text-[#5A606C]"
                      }`}
                    >
                      {row.late}
                    </td>
                    <td
                      className={`tabular-nums ${
                        row.absent > 0 ? "font-semibold text-[#9B2C2C] dark:text-rose-300" : "text-[#5A606C]"
                      }`}
                    >
                      {row.absent}
                    </td>
                    <td className="tabular-nums font-medium">{row.avgArrival}</td>
                    <td>
                      <span className={row.status.cls}>{row.status.label}</span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          /* Day-by-day clickable timesheet matrix preserved */
          <div className="matrix overflow-x-auto">
            <table>
              <thead>
                <tr>
                  <th className="sticky">Сотрудник</th>
                  {allDays.map((d) => (
                    <th key={d} className="day-col" title={d}>
                      {d.slice(8, 10)}
                    </th>
                  ))}
                  <th>Дн.</th>
                  <th>Итого</th>
                </tr>
              </thead>
              <tbody>
                {displayedUsers.map((u) => {
                  let totalMin = 0;
                  let workedDays = 0;
                  return (
                    <tr key={u.id}>
                      <td className="sticky">
                        <div className="flex items-center gap-2">
                          <Avatar name={u.full_name} role={u.role} size="sm" />
                          <strong className="truncate text-[#111318] dark:text-white">{u.full_name}</strong>
                        </div>
                      </td>
                      {allDays.map((d) => {
                        const r = byUserDay.get(`${u.id}:${d}`);
                        if (r) {
                          if (r.worked_minutes > 0 || r.first_in) workedDays++;
                          totalMin += r.worked_minutes;
                        }
                        return (
                          <td key={d} className="day-col">
                            <button
                              type="button"
                              className="cell-btn"
                              onClick={() => void openCell(u, d)}
                              title={
                                r
                                  ? `Приход: ${formatTime(r.first_in, tz)}, Уход: ${formatTime(r.last_out, tz)}`
                                  : "Добавить отметку"
                              }
                            >
                              <span
                                className={
                                  r ? "font-medium text-[#111318] dark:text-slate-100" : "text-slate-300 dark:text-slate-600"
                                }
                              >
                                {r ? formatMinutes(r.worked_minutes) : "·"}
                              </span>
                              {r?.has_manual && (
                                <span className="cell-manual inline-flex items-center">
                                  <Edit3 className="h-2.5 w-2.5" />
                                </span>
                              )}
                            </button>
                          </td>
                        );
                      })}
                      <td className="tabular-nums font-medium">{workedDays}</td>
                      <td className="tabular-nums font-bold text-[#2D5BEF] dark:text-blue-300">
                        {formatMinutes(totalMin)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Cell Audit Modal */}
      {cellModal && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          className="modal-backdrop"
          onClick={() => setCellModal(null)}
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.96, y: 8 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            className="modal"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="modal-header">
              <h2>
                <Calendar className="h-5 w-5 text-[#2D5BEF]" />
                {cellModal.user.full_name} — {cellModal.day.split("-").reverse().join(".")}
              </h2>
              <button type="button" className="sm" onClick={() => setCellModal(null)} aria-label="Закрыть">
                <X className="h-4 w-4" />
              </button>
            </div>

            {cellLoading ? (
              <div className="muted flex items-center gap-2">
                <Loader2 className="h-4 w-4 animate-spin" />
                Загрузка отметок…
              </div>
            ) : cellModal.logs.length === 0 ? (
              <div className="muted">За этот день отметок нет.</div>
            ) : (
              <div className="space-y-2.5">
                {cellModal.logs.map((l) => (
                  <div
                    key={l.id}
                    className="rounded-[16px] border border-[#EEF0F4] bg-[#F5F7FB] p-3.5 dark:border-slate-800 dark:bg-slate-800/40"
                    style={{ opacity: l.is_annulled ? 0.55 : 1 }}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <strong>{l.event_type === "check_in" ? "Приход" : "Уход"}</strong>
                        <span className="tabular-nums text-[#5A606C] dark:text-slate-300">
                          {formatTime(l.server_timestamp, tz)}
                        </span>
                        {l.is_annulled && (
                          <span className="badge err">
                            <Ban className="h-3 w-3" />
                            Аннулирована
                          </span>
                        )}
                        {!l.is_annulled && l.is_manual && (
                          <button type="button" className="badge-btn" onClick={() => setHistoryLog(l)}>
                            <Edit3 className="h-3 w-3" />
                            История правки
                          </button>
                        )}
                      </div>
                      {!l.is_annulled && isDev && (
                        <div className="actions">
                          <button type="button" className="sm" onClick={() => setEditMode({ kind: "update", log: l })}>
                            <Edit3 className="h-3 w-3" />
                            Изменить
                          </button>
                          <button
                            type="button"
                            className="sm danger-outline"
                            onClick={() => setEditMode({ kind: "annul", log: l })}
                          >
                            <Ban className="h-3 w-3" />
                            Аннулировать
                          </button>
                        </div>
                      )}
                    </div>
                    {l.edit_reason && <div className="small muted mt-1">Причина: {l.edit_reason}</div>}
                  </div>
                ))}
              </div>
            )}

            <div className="modal-footer">
              {isDev && (
                <button
                  type="button"
                  className="primary"
                  onClick={() =>
                    setEditMode({ kind: "create", defaultUserId: cellModal.user.id, defaultDate: cellModal.day })
                  }
                >
                  <Plus className="h-4 w-4" />
                  Добавить отметку
                </button>
              )}
              <button type="button" onClick={() => setCellModal(null)}>
                Закрыть
              </button>
            </div>
          </motion.div>
        </motion.div>
      )}

      {editMode && (
        <LogEditModal
          mode={editMode}
          staff={staff}
          tz={tz}
          onClose={() => setEditMode(null)}
          onSaved={() => {
            setEditMode(null);
            void load();
            if (cellModal) void openCell(cellModal.user, cellModal.day);
          }}
        />
      )}

      {historyLog && (
        <HistoryModal log={historyLog} staffMap={staffMap} tz={tz} onClose={() => setHistoryLog(null)} />
      )}
    </div>
  );
}
