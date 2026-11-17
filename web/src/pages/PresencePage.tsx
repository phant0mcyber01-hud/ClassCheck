import { useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "../auth";
import { supabase } from "../supabase";
import type { PresenceRow, PresenceStatus } from "../types";
import { formatTime, humanError, todayInTz } from "../utils";

const STATUS_META: Record<PresenceStatus, { label: string; dot: string }> = {
  in_school: { label: "В школе", dot: "🟢" },
  late: { label: "Опоздал", dot: "🟡" },
  absent: { label: "Отсутствует", dot: "🔴" },
  finished: { label: "Завершил смену", dot: "⚪" },
};

export default function PresencePage() {
  const { school } = useAuth();
  const tz = school!.timezone;
  const today = todayInTz(tz);

  const [date, setDate] = useState(today);
  const [rows, setRows] = useState<PresenceRow[]>([]);
  const [filter, setFilter] = useState<PresenceStatus | "all">("all");
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    const { data, error } = await supabase.rpc("get_presence", { p_date: date });
    if (error) setError(humanError(error));
    else {
      setError(null);
      setRows((data ?? []) as PresenceRow[]);
    }
    setLoading(false);
  }, [date]);

  useEffect(() => {
    setLoading(true);
    load();
  }, [load]);

  // Обновление в реальном времени через Supabase Realtime (п. 3.4.1 ТЗ)
  useEffect(() => {
    const channel = supabase
      .channel("presence-realtime")
      .on("postgres_changes", { event: "*", schema: "public", table: "attendance_logs" }, () => {
        load();
      })
      .subscribe();
    return () => {
      supabase.removeChannel(channel);
    };
  }, [load]);

  const counts = useMemo(() => {
    const c = { all: rows.length, in_school: 0, late: 0, absent: 0, finished: 0 };
    for (const r of rows) c[r.status]++;
    return c;
  }, [rows]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return rows.filter((r) => {
      if (filter !== "all" && r.status !== filter) return false;
      if (q && !r.full_name.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [rows, filter, search]);

  return (
    <div>
      <div className="page-header">
        <div>
          <h1>Монитор присутствия</h1>
          <div className="muted small">
            Начало смены: {school!.work_start_time.slice(0, 5)} ({tz})
          </div>
        </div>
        <span className="live-dot">Обновление в реальном времени</span>
      </div>

      <div className="kpi-grid">
        <button className={`kpi ${filter === "all" ? "active" : ""}`} onClick={() => setFilter("all")}>
          <span className="kpi-value">{counts.all}</span>
          <span className="kpi-label">Всего активных</span>
        </button>
        {(Object.keys(STATUS_META) as PresenceStatus[]).map((st) => (
          <button key={st} className={`kpi ${filter === st ? "active" : ""}`} onClick={() => setFilter(st)}>
            <span className="kpi-value">{counts[st]}</span>
            <span className="kpi-label">
              {STATUS_META[st].dot} {STATUS_META[st].label}
            </span>
          </button>
        ))}
      </div>

      <div className="toolbar">
        <label>
          Дата
          <input type="date" value={date} onChange={(e) => setDate(e.target.value)} />
        </label>
        <label style={{ minWidth: 240 }}>
          Поиск сотрудника
          <input
            type="text"
            placeholder="ФИО…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </label>
        <button onClick={load}>Обновить</button>
      </div>

      {error && <div className="error" style={{ marginBottom: 14 }}>{error}</div>}

      <div className="table-wrap">
        <table>
          <thead>
            <tr>
              <th>Сотрудник</th>
              <th>Роль</th>
              <th>Статус</th>
              <th>Первый приход</th>
              <th>Последний уход</th>
              <th>Журнал</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr>
                <td colSpan={6} className="muted">
                  Загрузка…
                </td>
              </tr>
            ) : filtered.length === 0 ? (
              <tr>
                <td colSpan={6} className="muted">
                  Нет сотрудников по выбранному фильтру
                </td>
              </tr>
            ) : (
              filtered.map((r) => {
                const meta = STATUS_META[r.status];
                return (
                  <tr key={r.user_id}>
                    <td>
                      <strong>{r.full_name}</strong>
                    </td>
                    <td className="muted">{r.role === "admin" ? "Завуч" : "Учитель"}</td>
                    <td>
                      <span className={`badge ${r.status}`}>
                        {meta.dot} {meta.label}
                      </span>
                    </td>
                    <td>{formatTime(r.first_in, tz)}</td>
                    <td>{formatTime(r.last_out, tz)}</td>
                    <td>
                      <Link className="small" to={`/journal?user=${r.user_id}&date=${date}`}>
                        Открыть отметки
                      </Link>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
