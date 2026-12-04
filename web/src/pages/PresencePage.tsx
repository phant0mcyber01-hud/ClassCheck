import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { Link } from "react-router-dom";
import {
  ArrowUpRight,
  CheckCheck,
  CheckCircle2,
  Clock,
  Loader2,
  Plus,
  Radio,
  RefreshCw,
  Search,
  UserX,
  Users,
} from "lucide-react";
import { useAuth } from "../auth";
import { LogEditModal, type EditModalMode } from "../components/LogAuditModal";
import { Avatar, MagicKpiCard, PageTransition, useScreenSize } from "../components/ui";
import { supabase } from "../supabase";
import type { PresenceRow, PresenceStatus, Profile } from "../types";
import { formatTime, humanError, todayInTz } from "../utils";

const STATUS_META: Record<
  PresenceStatus,
  { label: string; tone: "emerald" | "amber" | "rose" | "slate"; icon: ReactNode }
> = {
  in_school: { label: "В школе", tone: "emerald", icon: <CheckCircle2 className="h-4 w-4" /> },
  late: { label: "Опоздал", tone: "amber", icon: <Clock className="h-4 w-4" /> },
  absent: { label: "Отсутствует", tone: "rose", icon: <UserX className="h-4 w-4" /> },
  finished: { label: "Завершил смену", tone: "slate", icon: <CheckCheck className="h-4 w-4" /> },
};

export default function PresencePage() {
  const { school } = useAuth();
  const { isCompact } = useScreenSize();
  const tz = school!.timezone;
  const today = todayInTz(tz);

  const [date, setDate] = useState(today);
  const [rows, setRows] = useState<PresenceRow[]>([]);
  const [staff, setStaff] = useState<Profile[]>([]);
  const [filter, setFilter] = useState<PresenceStatus | "all">("all");
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [modal, setModal] = useState<EditModalMode | null>(null);

  useEffect(() => {
    supabase
      .from("users")
      .select("*")
      .eq("is_active", true)
      .order("full_name")
      .then(({ data }) => {
        if (data) setStaff(data as Profile[]);
      });
  }, []);

  const load = useCallback(async () => {
    const targetDate = date || today;
    const { data, error } = await supabase.rpc("get_presence", { p_date: targetDate });
    if (error) setError(humanError(error));
    else {
      setError(null);
      setRows((data ?? []) as PresenceRow[]);
    }
    setLoading(false);
  }, [date, today]);

  useEffect(() => {
    setLoading(true);
    load();
  }, [load]);

  const realtimeTimerRef = useRef<number | null>(null);

  // Обновление в реальном времени через Supabase Realtime (дебаунс 350 мс от всплесков запросов)
  useEffect(() => {
    const channel = supabase
      .channel("presence-realtime")
      .on("postgres_changes", { event: "*", schema: "public", table: "attendance_logs" }, () => {
        if (realtimeTimerRef.current !== null) {
          window.clearTimeout(realtimeTimerRef.current);
        }
        realtimeTimerRef.current = window.setTimeout(() => {
          realtimeTimerRef.current = null;
          void load();
        }, 350);
      })
      .subscribe();
    return () => {
      if (realtimeTimerRef.current !== null) {
        window.clearTimeout(realtimeTimerRef.current);
        realtimeTimerRef.current = null;
      }
      void supabase.removeChannel(channel);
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
    <PageTransition>
      <div className="page-header">
        <div>
          <h1>Монитор присутствия</h1>
          <div className="muted small mt-0.5 flex items-center gap-1.5">
            <Clock className="h-3.5 w-3.5" />
            <span>
              Начало смены: {school!.work_start_time.slice(0, 5)} ({tz})
            </span>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex items-center gap-2 rounded-full border border-blue-500/25 bg-blue-50 px-3 py-1.5 text-xs font-semibold text-blue-700 dark:bg-blue-950/50 dark:text-blue-300">
            <span className="relative flex h-2.5 w-2.5">
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-blue-400 opacity-75" />
              <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-blue-500" />
            </span>
            <Radio className="h-3.5 w-3.5" />
            <span>Обновление в реальном времени</span>
          </div>
          <button
            type="button"
            className="primary sm"
            onClick={() => setModal({ kind: "create", defaultDate: date })}
          >
            <Plus className="h-3.5 w-3.5" />
            Добавить отметку
          </button>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
        <MagicKpiCard
          label="Всего активных"
          value={counts.all}
          icon={<Users className="h-4 w-4" />}
          tone="neutral"
          active={filter === "all"}
          onClick={() => setFilter("all")}
        />
        {(Object.keys(STATUS_META) as PresenceStatus[]).map((st) => (
          <MagicKpiCard
            key={st}
            label={STATUS_META[st].label}
            value={counts[st]}
            icon={STATUS_META[st].icon}
            tone={STATUS_META[st].tone}
            active={filter === st}
            onClick={() => setFilter(st)}
          />
        ))}
      </div>

      <div className="toolbar">
        <label>
          Дата
          <input
            type="date"
            value={date}
            onChange={(e) => {
              if (e.target.value) setDate(e.target.value);
            }}
          />
        </label>
        <label className="min-w-[220px] flex-1 sm:max-w-sm">
          Поиск сотрудника
          <div className="relative">
            <Search aria-hidden="true" className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              autoComplete="off"
              placeholder="ФИО…"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full pl-10"
            />
          </div>
        </label>
        <button type="button" onClick={load} className="w-full sm:w-auto">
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
      ) : filtered.length === 0 ? (
        <div className="card py-10 text-center text-sm text-slate-500 dark:text-slate-400">
          Нет сотрудников по выбранному фильтру
        </div>
      ) : isCompact ? (
        <div className="grid gap-2.5 sm:grid-cols-2">
          {filtered.map((r) => {
            const meta = STATUS_META[r.status];
            return (
              <div key={r.user_id} className="card space-y-3 p-4">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex min-w-0 items-center gap-2.5">
                    <Avatar name={r.full_name} role={r.role} size="md" />
                    <div className="min-w-0">
                      <div className="truncate font-semibold text-slate-900 dark:text-white">{r.full_name}</div>
                      <div className="text-xs text-slate-500 dark:text-slate-400">
                        {r.role === "developer" ? "Разработчик" : r.role === "admin" ? "Завуч" : "Учитель"}
                      </div>
                    </div>
                  </div>
                  <span className={`badge ${r.status}`}>
                    {meta.icon}
                    {meta.label}
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-2 rounded-lg bg-slate-50 p-2.5 text-xs dark:bg-slate-800/50">
                  <div>
                    <span className="muted block">Приход</span>
                    <strong className="tabular-nums text-slate-900 dark:text-white">
                      {formatTime(r.first_in, tz)}
                    </strong>
                  </div>
                  <div>
                    <span className="muted block">Уход</span>
                    <strong className="tabular-nums text-slate-900 dark:text-white">
                      {formatTime(r.last_out, tz)}
                    </strong>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    className="primary sm w-full"
                    onClick={() => setModal({ kind: "create", defaultUserId: r.user_id, defaultDate: date })}
                  >
                    <Plus className="h-3.5 w-3.5" />
                    Отметка
                  </button>
                  <Link
                    className="inline-flex w-full items-center justify-center gap-1 rounded-lg bg-blue-50 px-3 py-1.5 text-xs font-semibold text-blue-700 no-underline transition hover:bg-blue-100 dark:bg-blue-950/50 dark:text-blue-300"
                    to={`/journal?user=${r.user_id}&date=${date}`}
                  >
                    Журнал
                    <ArrowUpRight className="h-3.5 w-3.5" />
                  </Link>
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Сотрудник</th>
                <th>Роль</th>
                <th>Статус</th>
                <th>Первый приход</th>
                <th>Последний уход</th>
                <th>Действия</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((r) => {
                const meta = STATUS_META[r.status];
                return (
                  <tr key={r.user_id}>
                    <td>
                      <div className="flex items-center gap-2.5">
                        <Avatar name={r.full_name} role={r.role} size="sm" />
                        <strong className="text-slate-900 dark:text-white">{r.full_name}</strong>
                      </div>
                    </td>
                    <td>
                      <span className="rounded-md bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                        {r.role === "developer" ? "Разработчик" : r.role === "admin" ? "Завуч" : "Учитель"}
                      </span>
                    </td>
                    <td>
                      <span className={`badge ${r.status}`}>
                        {meta.icon}
                        {meta.label}
                      </span>
                    </td>
                    <td className="tabular-nums font-medium">{formatTime(r.first_in, tz)}</td>
                    <td className="tabular-nums font-medium">{formatTime(r.last_out, tz)}</td>
                    <td>
                      <div className="actions">
                        <button
                          type="button"
                          className="primary sm"
                          onClick={() => setModal({ kind: "create", defaultUserId: r.user_id, defaultDate: date })}
                        >
                          <Plus className="h-3.5 w-3.5" />
                          Отметка
                        </button>
                        <Link
                          className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-semibold text-blue-700 no-underline transition hover:bg-blue-50 dark:text-blue-300 dark:hover:bg-blue-950/50"
                          to={`/journal?user=${r.user_id}&date=${date}`}
                        >
                          Журнал
                          <ArrowUpRight className="h-3.5 w-3.5" />
                        </Link>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {modal && (
        <LogEditModal
          mode={modal}
          staff={staff}
          tz={tz}
          onClose={() => setModal(null)}
          onSaved={() => {
            setModal(null);
            load();
          }}
        />
      )}
    </PageTransition>
  );
}
