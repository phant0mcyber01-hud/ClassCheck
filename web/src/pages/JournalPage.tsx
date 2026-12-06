import { useCallback, useEffect, useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { Ban, Edit3, Eye, EyeOff, Fingerprint, History, Loader2, LogIn, LogOut, MapPin, Plus, RefreshCw, ScanFace, ShieldCheck } from "lucide-react";
import { useAuth } from "../auth";
import { HistoryModal, LogEditModal, type EditModalMode } from "../components/LogAuditModal";
import { Avatar, PageTransition, useScreenSize } from "../components/ui";
import { supabase } from "../supabase";
import type { AttendanceLog, Profile } from "../types";
import { dayKeyInTz, formatDateTime, humanError, todayInTz } from "../utils";

export default function JournalPage() {
  const { school } = useAuth();
  const { isCompact } = useScreenSize();
  const tz = school!.timezone;
  const today = todayInTz(tz);
  const [params] = useSearchParams();

  const initialDate = params.get("date") ?? today;
  const [from, setFrom] = useState(initialDate);
  const [to, setTo] = useState(initialDate);
  const [userId, setUserId] = useState(params.get("user") ?? "");
  const [showAnnulled, setShowAnnulled] = useState(false);
  const [showCoords, setShowCoords] = useState(false);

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
    if (!from || !to || from > to) {
      setLogs([]);
      setLoading(false);
      return;
    }
    setLoading(true);
    // Берём с запасом ±1 день по UTC, затем фильтруем точно по дате в часовом поясе школы
    const fromBound = new Date(`${from}T00:00:00Z`);
    fromBound.setUTCDate(fromBound.getUTCDate() - 1);
    const toBound = new Date(`${to}T23:59:59Z`);
    toBound.setUTCDate(toBound.getUTCDate() + 1);
    if (Number.isNaN(fromBound.getTime()) || Number.isNaN(toBound.getTime())) {
      setLogs([]);
      setLoading(false);
      return;
    }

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
      const rows = ((data ?? []) as AttendanceLog[]).filter((l) => {
        const d = dayKeyInTz(l.server_timestamp, tz);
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
          className="primary w-full sm:w-auto"
          onClick={() => setEditMode({ kind: "create", defaultUserId: userId || undefined, defaultDate: to })}
        >
          <Plus className="h-4 w-4" />
          Добавить отметку вручную
        </button>
      </div>

      <div className="toolbar">
        <label>
          С даты
          <input type="date" value={from} onChange={(e) => { if (e.target.value) setFrom(e.target.value); }} />
        </label>
        <label>
          По дату
          <input type="date" value={to} onChange={(e) => { if (e.target.value) setTo(e.target.value); }} />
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
        <button
          type="button"
          className="sm w-full sm:w-auto"
          data-no-telemetry
          onClick={() => setShowCoords((v) => !v)}
        >
          {showCoords ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
          {showCoords ? "Скрыть координаты" : "Показать координаты"}
        </button>
        <button type="button" onClick={loadLogs} className="w-full sm:ml-auto sm:w-auto">
          <RefreshCw className={loading ? "h-4 w-4 animate-spin" : "h-4 w-4"} />
          Обновить
        </button>
      </div>

      {error && <div className="error">{error}</div>}

      {loading ? (
        <div className="card flex items-center justify-center gap-2 py-10 text-sm text-slate-500 dark:text-slate-400">
          <Loader2 className="h-4 w-4 animate-spin" />
          <span>Загрузка…</span>
        </div>
      ) : logs.length === 0 ? (
        <div className="card py-10 text-center text-sm text-slate-500 dark:text-slate-400">
          Записей за выбранный период нет
        </div>
      ) : isCompact ? (
        <div className="grid gap-2.5 sm:grid-cols-2">
          {logs.map((l) => {
            const owner = staffMap[l.user_id];
            const ownerName = owner?.full_name ?? l.user_id;
            return (
              <div
                key={l.id}
                className="card space-y-3 p-4"
                style={{ opacity: l.is_annulled ? 0.6 : 1 }}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex min-w-0 items-center gap-2.5">
                    <Avatar name={ownerName} role={owner?.role} size="md" />
                    <div className="min-w-0">
                      <div className="truncate font-semibold text-slate-900 dark:text-white">{ownerName}</div>
                      <div className="tabular-nums text-xs text-slate-500 dark:text-slate-400">
                        {formatDateTime(l.server_timestamp, tz)}
                      </div>
                    </div>
                  </div>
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
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {l.is_annulled ? (
                    <button type="button" className="badge-btn" onClick={() => setHistoryLog(l)}>
                      <Ban className="h-3 w-3" />
                      Аннулирована
                    </button>
                  ) : l.is_manual ? (
                    <button type="button" className="badge-btn" onClick={() => setHistoryLog(l)}>
                      <Edit3 className="h-3 w-3" />
                      Ручная правка
                    </button>
                  ) : l.credential_id?.startsWith("face:") ? (
                    <span className="badge ok">
                      <ScanFace className="h-3.5 w-3.5" />
                      Лицо БД + GPS
                    </span>
                  ) : l.biometric_verified ? (
                    <span className="badge ok">
                      <ShieldCheck className="h-3.5 w-3.5" />
                      Ключ БД + GPS
                    </span>
                  ) : (
                    <span className="badge ok">
                      <Fingerprint className="h-3.5 w-3.5" />
                      Биометрия + GPS
                    </span>
                  )}

                  {l.distance_to_school != null && (
                    <span className="inline-flex items-center gap-1 rounded-md bg-slate-100 px-2 py-0.5 text-xs text-slate-700 dark:bg-slate-800 dark:text-slate-300">
                      <MapPin className="h-3 w-3 text-blue-600 dark:text-blue-400" />
                      {Math.round(l.distance_to_school)} м
                    </span>
                  )}
                </div>

                {l.edit_reason && (
                  <div className="rounded-lg bg-slate-50 px-3 py-2 text-xs text-slate-600 dark:bg-slate-800/50 dark:text-slate-300">
                    Причина: {l.edit_reason}
                    {l.edited_by && (
                      <span className="muted ml-1">({staffMap[l.edited_by]?.full_name ?? l.edited_by})</span>
                    )}
                  </div>
                )}

                {(l.is_manual || !l.is_annulled) && (
                  <div className="actions pt-1">
                    {!l.is_annulled && (
                      <>
                        <button type="button" className="sm flex-1" onClick={() => setEditMode({ kind: "update", log: l })}>
                          <Edit3 className="h-3 w-3" />
                          Изменить
                        </button>
                        <button
                          type="button"
                          className="sm danger-outline flex-1"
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
                )}
              </div>
            );
          })}
        </div>
      ) : (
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
              {logs.map((l) => {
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
                          <MapPin className="h-3 w-3 text-blue-600 dark:text-blue-400" />
                          {Math.round(l.distance_to_school)} м
                          {showCoords && l.client_lat != null && l.client_lng != null
                            ? ` (${l.client_lat.toFixed(4)}, ${l.client_lng.toFixed(4)})`
                            : " • В геозоне"}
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
                      ) : l.credential_id?.startsWith("face:") ? (
                        <span className="badge ok">
                          <ScanFace className="h-3.5 w-3.5" />
                          Лицо БД + GPS
                        </span>
                      ) : l.biometric_verified ? (
                        <span className="badge ok">
                          <ShieldCheck className="h-3.5 w-3.5" />
                          Ключ БД + GPS
                        </span>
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
              })}
            </tbody>
          </table>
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
