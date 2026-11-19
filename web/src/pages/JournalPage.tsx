import { useCallback, useEffect, useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { Ban, Edit3, Fingerprint, History, LogIn, LogOut, MapPin, Plus, RefreshCw } from "lucide-react";
import { useAuth } from "../auth";
import { HistoryModal, LogEditModal, type EditModalMode } from "../components/LogAuditModal";
import { Avatar, PageTransition } from "../components/ui";
import { supabase } from "../supabase";
import type { AttendanceLog, Profile } from "../types";
import { formatDateTime, humanError, todayInTz } from "../utils";

export default function JournalPage() {
  const { school } = useAuth();
  const tz = school!.timezone;
  const today = todayInTz(tz);
  const [params] = useSearchParams();

  const initialDate = params.get("date") ?? today;
  const [from, setFrom] = useState(initialDate);
  const [to, setTo] = useState(initialDate);
  const [userId, setUserId] = useState(params.get("user") ?? "");
  const [showAnnulled, setShowAnnulled] = useState(false);

  const [staff, setStaff] = useState<Profile[]>([]);
  const [logs, setLogs] = useState<AttendanceLog[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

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

  const loadLogs = useCallback(async () => {
    setLoading(true);
    // Берём с запасом ±1 день по UTC, затем фильтруем точно по дате в часовом поясе школы
    const fromBound = new Date(`${from}T00:00:00Z`);
    fromBound.setUTCDate(fromBound.getUTCDate() - 1);
    const toBound = new Date(`${to}T23:59:59Z`);
    toBound.setUTCDate(toBound.getUTCDate() + 1);

    let q = supabase
      .from("attendance_logs")
      .select("*")
      .gte("server_timestamp", fromBound.toISOString())
      .lte("server_timestamp", toBound.toISOString())
      .order("server_timestamp", { ascending: false });

    if (userId) q = q.eq("user_id", userId);
    if (!showAnnulled) q = q.eq("is_annulled", false);

    const { data, error } = await q;
    if (error) {
      setError(humanError(error));
    } else {
      setError(null);
      const dayFmt = new Intl.DateTimeFormat("en-CA", {
        timeZone: tz,
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
      });
      const rows = ((data ?? []) as AttendanceLog[]).filter((l) => {
        const d = dayFmt.format(new Date(l.server_timestamp));
        return d >= from && d <= to;
      });
      setLogs(rows);
    }
    setLoading(false);
  }, [from, to, userId, showAnnulled, tz]);

  useEffect(() => {
    loadLogs();
  }, [loadLogs]);

  return (
    <PageTransition>
      <div className="page-header">
        <div>
          <h1>Журнал отметок</h1>
          <div className="muted small mt-0.5">Детальные события прихода/ухода, геопозиция и аудит ручных правок</div>
        </div>
        <button
          type="button"
          className="primary"
          onClick={() => setEditMode({ kind: "create", defaultUserId: userId || undefined, defaultDate: to })}
        >
          <Plus className="h-4 w-4" />
          Добавить отметку вручную
        </button>
      </div>

      <div className="toolbar">
        <label>
          С даты
          <input type="date" value={from} onChange={(e) => setFrom(e.target.value)} />
        </label>
        <label>
          По дату
          <input type="date" value={to} onChange={(e) => setTo(e.target.value)} />
        </label>
        <label className="min-w-[200px]">
          Сотрудник
          <select value={userId} onChange={(e) => setUserId(e.target.value)}>
            <option value="">Все сотрудники</option>
            {staff.map((s) => (
              <option key={s.id} value={s.id}>
                {s.full_name}
              </option>
            ))}
          </select>
        </label>
        <label className="inline-check">
          <input type="checkbox" checked={showAnnulled} onChange={(e) => setShowAnnulled(e.target.checked)} />
          Показать аннулированные
        </label>
        <button type="button" onClick={loadLogs} className="ml-auto">
          <RefreshCw className={loading ? "h-4 w-4 animate-spin" : "h-4 w-4"} />
          Обновить
        </button>
      </div>

      {error && <div className="error">{error}</div>}

      <div className="table-wrap">
        <table>
          <thead>
            <tr>
              <th>Серверное время ({tz})</th>
              <th>Сотрудник</th>
              <th>Событие</th>
              <th>Геопозиция / дистанция</th>
              <th>Источник</th>
              <th>Причина правки</th>
              <th>Действия</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr>
                <td colSpan={7} className="muted py-8 text-center">
                  Загрузка…
                </td>
              </tr>
            ) : logs.length === 0 ? (
              <tr>
                <td colSpan={7} className="muted py-8 text-center">
                  Записей за выбранный период нет
                </td>
              </tr>
            ) : (
              logs.map((l) => {
                const owner = staffMap[l.user_id];
                const ownerName = owner?.full_name ?? l.user_id;
                return (
                  <tr key={l.id} className={l.is_annulled ? "annulled" : ""}>
                    <td className="tabular-nums whitespace-nowrap">{formatDateTime(l.server_timestamp, tz)}</td>
                    <td>
                      <div className="flex items-center gap-2.5">
                        <Avatar name={ownerName} role={owner?.role} size="sm" />
                        <strong className="text-slate-900 dark:text-white">{ownerName}</strong>
                      </div>
                    </td>
                    <td>
                      <span className={`badge ${l.event_type === "check_in" ? "ok" : "neutral"}`}>
                        {l.event_type === "check_in" ? (
                          <>
                            <LogIn className="h-3.5 w-3.5" />
                            Приход
                          </>
                        ) : (
                          <>
                            <LogOut className="h-3.5 w-3.5" />
                            Уход
                          </>
                        )}
                      </span>
                    </td>
                    <td className="small muted">
                      {l.distance_to_school != null ? (
                        <span className="inline-flex items-center gap-1 rounded-md bg-slate-100 px-2 py-0.5 text-xs text-slate-700 dark:bg-slate-800 dark:text-slate-300">
                          <MapPin className="h-3 w-3 text-emerald-600 dark:text-emerald-400" />
                          {Math.round(l.distance_to_school)} м ({l.client_lat?.toFixed(5)}, {l.client_lng?.toFixed(5)})
                        </span>
                      ) : (
                        "—"
                      )}
                    </td>
                    <td>
                      {l.is_annulled ? (
                        <button type="button" className="badge-btn" onClick={() => setHistoryLog(l)} title="Открыть историю">
                          <Ban className="h-3 w-3" />
                          Аннулирована
                        </button>
                      ) : l.is_manual ? (
                        <button type="button" className="badge-btn" onClick={() => setHistoryLog(l)} title="Открыть историю">
                          <Edit3 className="h-3 w-3" />
                          Ручная правка
                        </button>
                      ) : (
                        <span className="badge ok">
                          <Fingerprint className="h-3.5 w-3.5" />
                          Биометрия + GPS
                        </span>
                      )}
                    </td>
                    <td className="small">
                      {l.edit_reason ? (
                        <>
                          {l.edit_reason}
                          {l.edited_by && (
                            <div className="muted">({staffMap[l.edited_by]?.full_name ?? l.edited_by})</div>
                          )}
                        </>
                      ) : (
                        "—"
                      )}
                    </td>
                    <td>
                      <div className="actions">
                        {!l.is_annulled && (
                          <>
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
                          </>
                        )}
                        {l.is_manual && (
                          <button type="button" className="sm" onClick={() => setHistoryLog(l)}>
                            <History className="h-3 w-3" />
                            История
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {editMode && (
        <LogEditModal
          mode={editMode}
          staff={staff}
          tz={tz}
          onClose={() => setEditMode(null)}
          onSaved={() => {
            setEditMode(null);
            loadLogs();
          }}
        />
      )}

      {historyLog && (
        <HistoryModal log={historyLog} staffMap={staffMap} tz={tz} onClose={() => setHistoryLog(null)} />
      )}
    </PageTransition>
  );
}
