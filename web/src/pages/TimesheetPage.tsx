import { useCallback, useEffect, useMemo, useState } from "react";
import ExcelJS from "exceljs";
import { motion } from "framer-motion";
import {
  Ban,
  Calendar,
  Edit3,
  FileDown,
  FileSpreadsheet,
  LayoutGrid,
  List,
  Loader2,
  Plus,
  X,
} from "lucide-react";
import { useAuth } from "../auth";
import { HistoryModal, LogEditModal, type EditModalMode } from "../components/LogAuditModal";
import { Avatar, PageTransition, cn } from "../components/ui";
import { supabase } from "../supabase";
import type { AttendanceLog, Profile, TimesheetRow } from "../types";
import { daysBetween, formatMinutes, formatTime, humanError, monthBounds, todayInTz } from "../utils";

export default function TimesheetPage() {
  const { school } = useAuth();
  const tz = school!.timezone;
  const currentMonth = todayInTz(tz).slice(0, 7);
  const initialBounds = monthBounds(currentMonth);

  const [month, setMonth] = useState(currentMonth);
  const [from, setFrom] = useState(initialBounds.from);
  const [to, setTo] = useState(initialBounds.to);
  const [userId, setUserId] = useState("");
  const [viewMode, setViewMode] = useState<"matrix" | "list">("matrix");

  const [staff, setStaff] = useState<Profile[]>([]);
  const [rows, setRows] = useState<TimesheetRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [exporting, setExporting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Модалка детализации ячейки «сотрудник + день»
  const [cellModal, setCellModal] = useState<{ user: Profile; day: string; logs: AttendanceLog[] } | null>(null);
  const [cellLoading, setCellLoading] = useState(false);
  const [editMode, setEditMode] = useState<EditModalMode | null>(null);
  const [historyLog, setHistoryLog] = useState<AttendanceLog | null>(null);

  const staffMap = useMemo(() => Object.fromEntries(staff.map((s) => [s.id, s])), [staff]);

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
    if (!from || !to || from > to) return;
    setLoading(true);
    const { data, error } = await supabase.rpc("get_timesheet", {
      p_from: from,
      p_to: to,
      p_user_id: userId || null,
    });
    if (error) setError(humanError(error));
    else {
      setError(null);
      setRows((data ?? []) as TimesheetRow[]);
    }
    setLoading(false);
  }, [from, to, userId]);

  useEffect(() => {
    load();
  }, [load]);

  function onMonthChange(ym: string) {
    setMonth(ym);
    if (ym) {
      const b = monthBounds(ym);
      setFrom(b.from);
      setTo(b.to);
    }
  }

  const days = useMemo(() => (from && to && from <= to ? daysBetween(from, to) : []), [from, to]);

  const byUserDay = useMemo(() => {
    const map = new Map<string, TimesheetRow>();
    for (const r of rows) {
      const d = String(r.work_date).slice(0, 10);
      map.set(`${r.user_id}:${d}`, r);
    }
    return map;
  }, [rows]);

  const displayedUsers = useMemo(() => {
    const withLogs = new Set(rows.map((r) => r.user_id));
    return staff.filter((s) => {
      if (userId) return s.id === userId;
      return s.is_active || withLogs.has(s.id);
    });
  }, [staff, rows, userId]);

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

    const dayFmt = new Intl.DateTimeFormat("en-CA", {
      timeZone: tz,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    });
    const dayLogs = ((data ?? []) as AttendanceLog[]).filter(
      (l) => dayFmt.format(new Date(l.server_timestamp)) === day,
    );
    setCellModal({ user, day, logs: dayLogs });
    setCellLoading(false);
  }

  async function exportXlsx() {
    setExporting(true);
    try {
      const wb = new ExcelJS.Workbook();
      wb.creator = "Школьный Табель";

      // Лист 1: Сводная матрица по дням
      const ws = wb.addWorksheet("Сводный табель");
      ws.addRow([`${school!.name} — Табель учёта рабочего времени (${from} — ${to})`]);
      ws.getRow(1).font = { bold: true, size: 13 };
      ws.addRow([]);

      const header = ["Сотрудник", ...days.map((d) => d.slice(8, 10) + "." + d.slice(5, 7)), "Дней", "Итого (ч:м)", "Итого (ч)"];
      const hRow = ws.addRow(header);
      hRow.font = { bold: true };
      hRow.eachCell((c) => {
        c.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFE7F3F0" } };
        c.border = { bottom: { style: "thin", color: { argb: "FFCBD5E1" } } };
      });

      for (const u of displayedUsers) {
        let totalMin = 0;
        let workedDays = 0;
        const cells = days.map((d) => {
          const r = byUserDay.get(`${u.id}:${d}`);
          if (!r) return "";
          if (r.worked_minutes > 0 || r.first_in) workedDays++;
          totalMin += r.worked_minutes;
          return formatMinutes(r.worked_minutes) + (r.has_manual ? " *" : "");
        });
        ws.addRow([
          u.full_name,
          ...cells,
          workedDays,
          formatMinutes(totalMin),
          Number((totalMin / 60).toFixed(2)),
        ]);
      }

      ws.getColumn(1).width = 30;
      for (let i = 2; i <= days.length + 1; i++) ws.getColumn(i).width = 7;
      ws.getColumn(days.length + 2).width = 8;
      ws.getColumn(days.length + 3).width = 13;
      ws.getColumn(days.length + 4).width = 11;

      // Лист 2: Детализация (первый приход, последний уход, часы)
      const ws2 = wb.addWorksheet("Детализация");
      const h2 = ws2.addRow(["Сотрудник", "Дата", "Первый приход", "Последний уход", "Отработано", "Ручная правка"]);
      h2.font = { bold: true };
      for (const r of rows) {
        ws2.addRow([
          r.full_name,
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
      downloadBlob(
        new Blob([buf], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" }),
        `tabel_${from}_${to}.xlsx`,
      );
    } finally {
      setExporting(false);
    }
  }

  function exportCsv() {
    const sep = ";";
    const lines = [
      ["Сотрудник", "Дата", "Первый приход", "Последний уход", "Отработано (ч:м)", "Минут", "Ручная правка"].join(sep),
      ...rows.map((r) =>
        [
          `"${r.full_name.replace(/"/g, '""')}"`,
          String(r.work_date).slice(0, 10),
          formatTime(r.first_in, tz),
          formatTime(r.last_out, tz),
          formatMinutes(r.worked_minutes),
          r.worked_minutes,
          r.has_manual ? "Да" : "Нет",
        ].join(sep),
      ),
    ];
    downloadBlob(new Blob(["\uFEFF" + lines.join("\r\n")], { type: "text/csv;charset=utf-8" }), `tabel_${from}_${to}.csv`);
  }

  return (
    <PageTransition>
      <div className="page-header">
        <div>
          <h1>Электронный табель</h1>
          <div className="muted small mt-0.5">Сводка отработанного времени по дням и выгрузка отчётов</div>
        </div>
        <div className="actions w-full sm:w-auto">
          <button type="button" onClick={exportCsv} disabled={loading || rows.length === 0} className="flex-1 sm:flex-none">
            <FileDown className="h-4 w-4" />
            Экспорт CSV
          </button>
          <button type="button" className="primary flex-1 sm:flex-none" onClick={exportXlsx} disabled={loading || exporting}>
            {exporting ? <Loader2 className="h-4 w-4 animate-spin" /> : <FileSpreadsheet className="h-4 w-4" />}
            {exporting ? "Формирование…" : "Скачать Excel (.xlsx)"}
          </button>
        </div>
      </div>

      <div className="toolbar">
        <label>
          Быстрый выбор месяца
          <input type="month" value={month} onChange={(e) => onMonthChange(e.target.value)} />
        </label>
        <label>
          С даты
          <input
            type="date"
            value={from}
            onChange={(e) => {
              setMonth("");
              setFrom(e.target.value);
            }}
          />
        </label>
        <label>
          По дату
          <input
            type="date"
            value={to}
            onChange={(e) => {
              setMonth("");
              setTo(e.target.value);
            }}
          />
        </label>
        <label className="min-w-[200px]">
          Сотрудник
          <select value={userId} onChange={(e) => setUserId(e.target.value)}>
            <option value="">Вся школа</option>
            {staff.map((s) => (
              <option key={s.id} value={s.id}>
                {s.full_name}
              </option>
            ))}
          </select>
        </label>

        <div className="inline-flex w-full rounded-lg border border-slate-200 bg-slate-100/80 p-1 dark:border-slate-700 dark:bg-slate-800/80 sm:ml-auto sm:w-auto">
          <button
            type="button"
            onClick={() => setViewMode("matrix")}
            className={cn(
              "sm flex-1 border-0 px-3 py-1.5 sm:flex-none",
              viewMode === "matrix"
                ? "bg-white text-emerald-700 shadow-sm dark:bg-slate-900 dark:text-emerald-300"
                : "bg-transparent text-slate-600 hover:bg-transparent dark:text-slate-300",
            )}
          >
            <LayoutGrid className="h-3.5 w-3.5" />
            Сетка по дням
          </button>
          <button
            type="button"
            onClick={() => setViewMode("list")}
            className={cn(
              "sm flex-1 border-0 px-3 py-1.5 sm:flex-none",
              viewMode === "list"
                ? "bg-white text-emerald-700 shadow-sm dark:bg-slate-900 dark:text-emerald-300"
                : "bg-transparent text-slate-600 hover:bg-transparent dark:text-slate-300",
            )}
          >
            <List className="h-3.5 w-3.5" />
            Список (приход/уход)
          </button>
        </div>
      </div>

      {error && <div className="error">{error}</div>}

      {loading ? (
        <div className="card flex items-center justify-center gap-2 py-10 text-sm text-slate-500 dark:text-slate-400">
          <Loader2 className="h-4 w-4 animate-spin" />
          <span>Загрузка…</span>
        </div>
      ) : viewMode === "matrix" ? (
        displayedUsers.length === 0 ? (
          <div className="card py-10 text-center text-sm text-slate-500 dark:text-slate-400">
            Нет данных за период
          </div>
        ) : (
          <div className="table-wrap matrix">
            <table>
              <thead>
                <tr>
                  <th className="sticky">Сотрудник</th>
                  {days.map((d) => (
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
                          <strong className="truncate text-slate-900 dark:text-white">{u.full_name}</strong>
                        </div>
                      </td>
                      {days.map((d) => {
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
                              onClick={() => openCell(u, d)}
                              title={
                                r
                                  ? `Приход: ${formatTime(r.first_in, tz)}, Уход: ${formatTime(r.last_out, tz)}${r.has_manual ? " (есть ручная правка — нажмите для просмотра)" : ""}`
                                  : "Нажмите, чтобы добавить отметку"
                              }
                            >
                              <span
                                className={
                                  r ? "font-medium text-slate-800 dark:text-slate-100" : "text-slate-300 dark:text-slate-600"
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
                      <td className="tabular-nums">
                        <strong className="text-emerald-700 dark:text-emerald-300">{formatMinutes(totalMin)}</strong>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )
      ) : rows.length === 0 ? (
        <div className="card py-10 text-center text-sm text-slate-500 dark:text-slate-400">
          Записей за период нет
        </div>
      ) : (
        <>
          {/* Мобильный список в режиме «Список» */}
          <div className="grid gap-2.5 md:hidden">
            {rows.map((r) => {
              const d = String(r.work_date).slice(0, 10);
              const u = staffMap[r.user_id];
              return (
                <div key={`${r.user_id}:${d}`} className="card space-y-3 p-4">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex min-w-0 items-center gap-2.5">
                      <Avatar name={r.full_name} role={u?.role} size="md" />
                      <div className="min-w-0">
                        <div className="truncate font-semibold text-slate-900 dark:text-white">{r.full_name}</div>
                        <div className="tabular-nums text-xs text-slate-500 dark:text-slate-400">
                          {d.split("-").reverse().join(".")}
                        </div>
                      </div>
                    </div>
                    <strong className="tabular-nums text-emerald-700 dark:text-emerald-300">
                      {formatMinutes(r.worked_minutes)} ч
                    </strong>
                  </div>

                  <div className="grid grid-cols-2 gap-2 rounded-lg bg-slate-50 p-2.5 text-xs dark:bg-slate-800/50">
                    <div>
                      <span className="muted block">Первый приход</span>
                      <strong className="tabular-nums">{formatTime(r.first_in, tz)}</strong>
                    </div>
                    <div>
                      <span className="muted block">Последний уход</span>
                      <strong className="tabular-nums">{formatTime(r.last_out, tz)}</strong>
                    </div>
                  </div>

                  <div>
                    {r.has_manual ? (
                      <button type="button" className="badge-btn" onClick={() => u && openCell(u, d)}>
                        <Edit3 className="h-3 w-3" />
                        Ручная правка
                      </button>
                    ) : (
                      <button type="button" className="sm w-full" onClick={() => u && openCell(u, d)}>
                        Подробнее
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          {/* Десктопная таблица в режиме «Список» */}
          <div className="table-wrap hidden md:block">
            <table>
              <thead>
                <tr>
                  <th>Сотрудник</th>
                  <th>Дата</th>
                  <th>Первый приход</th>
                  <th>Последний уход</th>
                  <th>Отработано</th>
                  <th>Правки</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => {
                  const d = String(r.work_date).slice(0, 10);
                  const u = staffMap[r.user_id];
                  return (
                    <tr key={`${r.user_id}:${d}`}>
                      <td>
                        <div className="flex items-center gap-2.5">
                          <Avatar name={r.full_name} role={u?.role} size="sm" />
                          <strong>{r.full_name}</strong>
                        </div>
                      </td>
                      <td className="tabular-nums">{d.split("-").reverse().join(".")}</td>
                      <td className="tabular-nums">{formatTime(r.first_in, tz)}</td>
                      <td className="tabular-nums">{formatTime(r.last_out, tz)}</td>
                      <td className="tabular-nums">
                        <strong>{formatMinutes(r.worked_minutes)}</strong>
                      </td>
                      <td>
                        {r.has_manual ? (
                          <button
                            type="button"
                            className="badge-btn"
                            onClick={() => u && openCell(u, d)}
                            title="Посмотреть историю изменений"
                          >
                            <Edit3 className="h-3 w-3" />
                            Ручная правка
                          </button>
                        ) : (
                          <button type="button" className="sm" onClick={() => u && openCell(u, d)}>
                            Подробнее
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </>
      )}

      <div className="muted small flex items-center gap-1.5">
        <Edit3 className="h-3.5 w-3.5 shrink-0 text-amber-500" />
        <span>
          Нажмите на любую ячейку, чтобы увидеть отметки за день, просмотреть историю ручных правок или внести
          корректировку.
        </span>
      </div>

      {cellModal && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          className="modal-backdrop"
          onClick={() => setCellModal(null)}
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.95, y: 8 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            transition={{ type: "spring", stiffness: 360, damping: 28 }}
            className="modal"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="modal-header">
              <h2>
                <Calendar className="h-5 w-5 text-emerald-600 dark:text-emerald-400" />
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
                    className="rounded-xl border border-slate-200 bg-slate-50/70 p-3 dark:border-slate-800 dark:bg-slate-800/40"
                    style={{ opacity: l.is_annulled ? 0.55 : 1 }}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <strong>{l.event_type === "check_in" ? "Приход" : "Уход"}</strong>
                        <span className="tabular-nums text-slate-600 dark:text-slate-300">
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
                      {!l.is_annulled && (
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
              <button
                type="button"
                className="primary"
                onClick={() =>
                  setEditMode({ kind: "create", defaultUserId: cellModal.user.id, defaultDate: cellModal.day })
                }
              >
                <Plus className="h-4 w-4" />
                Добавить отметку за этот день
              </button>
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
            load();
            if (cellModal) openCell(cellModal.user, cellModal.day);
          }}
        />
      )}

      {historyLog && (
        <HistoryModal log={historyLog} staffMap={staffMap} tz={tz} onClose={() => setHistoryLog(null)} />
      )}
    </PageTransition>
  );
}

function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}
