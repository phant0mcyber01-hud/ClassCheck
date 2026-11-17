import { useCallback, useEffect, useMemo, useState } from "react";
import ExcelJS from "exceljs";
import { useAuth } from "../auth";
import { HistoryModal, LogEditModal, type EditModalMode } from "../components/LogAuditModal";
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
    <div>
      <div className="page-header">
        <h1>Электронный табель</h1>
        <div className="actions">
          <button onClick={exportCsv} disabled={loading || rows.length === 0}>
            Экспорт CSV
          </button>
          <button className="primary" onClick={exportXlsx} disabled={loading || exporting}>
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
        <label>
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
        <div className="actions">
          <button className={viewMode === "matrix" ? "primary" : ""} onClick={() => setViewMode("matrix")}>
            Сетка по дням
          </button>
          <button className={viewMode === "list" ? "primary" : ""} onClick={() => setViewMode("list")}>
            Список (приход/уход)
          </button>
        </div>
      </div>

      {error && <div className="error" style={{ marginBottom: 14 }}>{error}</div>}

      {viewMode === "matrix" ? (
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
              {loading ? (
                <tr>
                  <td colSpan={days.length + 3} className="muted">
                    Загрузка…
                  </td>
                </tr>
              ) : displayedUsers.length === 0 ? (
                <tr>
                  <td colSpan={days.length + 3} className="muted">
                    Нет данных за период
                  </td>
                </tr>
              ) : (
                displayedUsers.map((u) => {
                  let totalMin = 0;
                  let workedDays = 0;
                  return (
                    <tr key={u.id}>
                      <td className="sticky">
                        <strong>{u.full_name}</strong>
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
                              className="cell-btn"
                              onClick={() => openCell(u, d)}
                              title={
                                r
                                  ? `Приход: ${formatTime(r.first_in, tz)}, Уход: ${formatTime(r.last_out, tz)}${r.has_manual ? " (есть ручная правка — нажмите для просмотра)" : ""}`
                                  : "Нажмите, чтобы добавить отметку"
                              }
                            >
                              <span>{r ? formatMinutes(r.worked_minutes) : "·"}</span>
                              {r?.has_manual && <span className="cell-manual">✎</span>}
                            </button>
                          </td>
                        );
                      })}
                      <td>{workedDays}</td>
                      <td>
                        <strong>{formatMinutes(totalMin)}</strong>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="table-wrap">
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
              {loading ? (
                <tr>
                  <td colSpan={6} className="muted">
                    Загрузка…
                  </td>
                </tr>
              ) : rows.length === 0 ? (
                <tr>
                  <td colSpan={6} className="muted">
                    Записей за период нет
                  </td>
                </tr>
              ) : (
                rows.map((r) => {
                  const d = String(r.work_date).slice(0, 10);
                  const u = staffMap[r.user_id];
                  return (
                    <tr key={`${r.user_id}:${d}`}>
                      <td>
                        <strong>{r.full_name}</strong>
                      </td>
                      <td>{d.split("-").reverse().join(".")}</td>
                      <td>{formatTime(r.first_in, tz)}</td>
                      <td>{formatTime(r.last_out, tz)}</td>
                      <td>
                        <strong>{formatMinutes(r.worked_minutes)}</strong>
                      </td>
                      <td>
                        {r.has_manual ? (
                          <button
                            className="badge-btn"
                            onClick={() => u && openCell(u, d)}
                            title="Посмотреть историю изменений"
                          >
                            ✎ Ручная правка
                          </button>
                        ) : (
                          <button className="sm" onClick={() => u && openCell(u, d)}>
                            Подробнее
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      )}

      <div className="muted small" style={{ marginTop: 10 }}>
        Нажмите на любую ячейку, чтобы увидеть отметки за день, просмотреть историю ручных правок (✎) или внести корректировку.
      </div>

      {cellModal && (
        <div className="modal-backdrop" onClick={() => setCellModal(null)}>
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h2>
                {cellModal.user.full_name} — {cellModal.day.split("-").reverse().join(".")}
              </h2>
              <button className="sm" onClick={() => setCellModal(null)}>
                ✕
              </button>
            </div>

            {cellLoading ? (
              <div className="muted">Загрузка отметок…</div>
            ) : cellModal.logs.length === 0 ? (
              <div className="muted">За этот день отметок нет.</div>
            ) : (
              cellModal.logs.map((l) => (
                <div
                  key={l.id}
                  className="card"
                  style={{ padding: "10px 12px", opacity: l.is_annulled ? 0.55 : 1 }}
                >
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8 }}>
                    <div>
                      <strong>{l.event_type === "check_in" ? "Приход" : "Уход"}</strong> —{" "}
                      {formatTime(l.server_timestamp, tz)}
                      {l.is_annulled && <span className="badge err" style={{ marginLeft: 8 }}>Аннулирована</span>}
                      {!l.is_annulled && l.is_manual && (
                        <button
                          className="badge-btn"
                          style={{ marginLeft: 8 }}
                          onClick={() => setHistoryLog(l)}
                        >
                          ✎ История правки
                        </button>
                      )}
                    </div>
                    {!l.is_annulled && (
                      <div className="actions">
                        <button className="sm" onClick={() => setEditMode({ kind: "update", log: l })}>
                          Изменить
                        </button>
                        <button className="sm danger-outline" onClick={() => setEditMode({ kind: "annul", log: l })}>
                          Аннулировать
                        </button>
                      </div>
                    )}
                  </div>
                  {l.edit_reason && <div className="small muted">Причина: {l.edit_reason}</div>}
                </div>
              ))
            )}

            <div className="modal-footer">
              <button
                className="primary"
                onClick={() =>
                  setEditMode({ kind: "create", defaultUserId: cellModal.user.id, defaultDate: cellModal.day })
                }
              >
                + Добавить отметку за этот день
              </button>
              <button onClick={() => setCellModal(null)}>Закрыть</button>
            </div>
          </div>
        </div>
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
    </div>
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
