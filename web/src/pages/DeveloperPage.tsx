import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Activity,
  AlertTriangle,
  Bug,
  ChevronDown,
  ChevronUp,
  Eye,
  EyeOff,
  Info,
  Loader2,
  MousePointerClick,
  Radio,
  RefreshCw,
  Search,
  Shield,
  Smartphone,
  Terminal,
  Trash2,
  Users,
} from "lucide-react";
import { Avatar, MagicKpiCard, PageTransition, useScreenSize } from "../components/ui";
import { supabase } from "../supabase";
import { logTelemetry } from "../telemetry";
import type { Role, TelemetryLevel, TelemetryLog } from "../types";
import { formatDateTime, humanError, maskEmail, maskFullName } from "../utils";
import { useAuth } from "../auth";

const LEVEL_META: Record<TelemetryLevel, { label: string; cls: string }> = {
  info: { label: "Событие", cls: "neutral" },
  action: { label: "Нажатие", cls: "ok" },
  warn: { label: "Предупреждение", cls: "late" },
  error: { label: "Баг / Ошибка", cls: "err" },
};

export default function DeveloperPage() {
  const { school } = useAuth();
  const { isCompact } = useScreenSize();
  const tz = school?.timezone ?? "Asia/Tashkent";

  const [logs, setLogs] = useState<TelemetryLog[]>([]);
  const [levelFilter, setLevelFilter] = useState<TelemetryLevel | "all">("all");
  const [platformFilter, setPlatformFilter] = useState<"all" | "iPhone" | "Android" | "Desktop">("all");
  const [search, setSearch] = useState("");
  const [maskPii, setMaskPii] = useState(true);
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [clearing, setClearing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    const { data, error } = await supabase
      .from("app_telemetry_logs")
      .select("*")
      .order("created_at", { ascending: false })
      .limit(250);
    if (error) setError(humanError(error));
    else {
      setError(null);
      setLogs((data ?? []) as TelemetryLog[]);
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    setLoading(true);
    load();
  }, [load]);

  useEffect(() => {
    const channel = supabase
      .channel("dev-telemetry-realtime")
      .on("postgres_changes", { event: "*", schema: "public", table: "app_telemetry_logs" }, () => {
        load();
      })
      .subscribe();
    return () => {
      supabase.removeChannel(channel);
    };
  }, [load]);

  const counts = useMemo(() => {
    const uniqueUsers = new Set<string>();
    let actions = 0;
    let warns = 0;
    let errors = 0;
    for (const l of logs) {
      if (l.user_id || l.user_email) uniqueUsers.add(l.user_id ?? l.user_email ?? "");
      if (l.level === "action") actions++;
      else if (l.level === "warn") warns++;
      else if (l.level === "error") errors++;
    }
    return { users: uniqueUsers.size, actions, warns, errors };
  }, [logs]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return logs.filter((l) => {
      if (levelFilter !== "all" && l.level !== levelFilter) return false;
      if (platformFilter !== "all") {
        const p = (l.platform ?? "").toLowerCase();
        if (platformFilter === "iPhone" && !p.includes("iphone") && !p.includes("ipad") && !p.includes("ios")) {
          return false;
        }
        if (platformFilter === "Android" && !p.includes("android")) return false;
        if (platformFilter === "Desktop" && !p.includes("desktop")) return false;
      }
      if (q) {
        const hay = `${l.user_name ?? ""} ${l.user_email ?? ""} ${l.event_name} ${l.message ?? ""} ${l.route ?? ""}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [logs, levelFilter, platformFilter, search]);

  async function clearLogs() {
    if (!window.confirm("Очистить все логи телеметрии вашей школы? Это действие нельзя отменить.")) {
      return;
    }
    setClearing(true);
    const { error } = await supabase
      .from("app_telemetry_logs")
      .delete()
      .neq("id", "00000000-0000-0000-0000-000000000000");
    setClearing(false);
    if (error) setError(humanError(error));
    else load();
  }

  async function sendTestEvent(kind: "action" | "error") {
    await logTelemetry({
      level: kind,
      eventName: kind === "error" ? "dev.test_bug" : "dev.test_action",
      message: kind === "error" ? "Тестовый баг-репорт от разработчика" : "Тестовое действие из консоли разработчика",
      metadata: { test: true, timestamp: new Date().toISOString() },
    });
    await load();
  }

  return (
    <PageTransition>
      <div className="page-header">
        <div>
          <h1 className="flex items-center gap-2">
            <Terminal className="h-6 w-6 text-blue-700 dark:text-blue-400" />
            <span>Консоль разработчика и аудит багов</span>
          </h1>
          <div className="muted small mt-0.5">
            Полный журнал: кто зашёл, с какого устройства (iPhone/Android/ПК), что нажал и какие ошибки возникли
          </div>
        </div>
        <div className="inline-flex items-center gap-2 rounded-full border border-blue-500/25 bg-blue-50 px-3 py-1.5 text-xs font-semibold text-blue-700 dark:bg-blue-950/50 dark:text-blue-300">
          <span className="relative flex h-2.5 w-2.5">
            <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-blue-400 opacity-75" />
            <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-blue-600" />
          </span>
          <Radio className="h-3.5 w-3.5" />
          <span>Live телеметрия</span>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <MagicKpiCard
          label="Активных пользователей"
          value={counts.users}
          icon={<Users className="h-4 w-4" />}
          tone="neutral"
          active={levelFilter === "all"}
          onClick={() => setLevelFilter("all")}
        />
        <MagicKpiCard
          label="Нажатий и действий"
          value={counts.actions}
          icon={<MousePointerClick className="h-4 w-4" />}
          tone="emerald"
          active={levelFilter === "action"}
          onClick={() => setLevelFilter("action")}
        />
        <MagicKpiCard
          label="Предупреждений"
          value={counts.warns}
          icon={<AlertTriangle className="h-4 w-4" />}
          tone="amber"
          active={levelFilter === "warn"}
          onClick={() => setLevelFilter("warn")}
        />
        <MagicKpiCard
          label="Багов и ошибок"
          value={counts.errors}
          icon={<Bug className="h-4 w-4" />}
          tone="rose"
          active={levelFilter === "error"}
          onClick={() => setLevelFilter("error")}
        />
      </div>

      <div className="toolbar">
        <label>
          Уровень
          <select value={levelFilter} onChange={(e) => setLevelFilter(e.target.value as TelemetryLevel | "all")}>
            <option value="all">Все события</option>
            <option value="error">Баги / Ошибки</option>
            <option value="warn">Предупреждения</option>
            <option value="action">Нажатия / Действия</option>
            <option value="info">Входы и просмотры</option>
          </select>
        </label>
        <label>
          Платформа
          <select
            value={platformFilter}
            onChange={(e) => setPlatformFilter(e.target.value as "all" | "iPhone" | "Android" | "Desktop")}
          >
            <option value="all">Все устройства</option>
            <option value="iPhone">iPhone / iPad (iOS)</option>
            <option value="Android">Android</option>
            <option value="Desktop">Компьютер (Desktop)</option>
          </select>
        </label>
        <label className="min-w-[220px] flex-1 sm:max-w-sm">
          Поиск по пользователю, событию или ошибке
          <div className="relative">
            <Search aria-hidden="true" className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              autoComplete="off"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Имя, /checkin, error…"
              className="w-full pl-10"
            />
          </div>
        </label>
        <div className="actions w-full sm:ml-auto sm:w-auto">
          <button
            type="button"
            className={maskPii ? "sm border-blue-300 bg-blue-50 text-blue-700 dark:border-blue-800 dark:bg-blue-950/60 dark:text-blue-300" : "sm"}
            data-no-telemetry
            onClick={() => setMaskPii((v) => !v)}
          >
            <Shield className="h-3.5 w-3.5" />
            {maskPii ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
            {maskPii ? "Защита ПДн: вкл" : "Защита ПДн: выкл"}
          </button>
          <button type="button" className="sm" data-no-telemetry onClick={() => sendTestEvent("action")}>
            <Activity className="h-3.5 w-3.5" />
            Тест действия
          </button>
          <button type="button" className="sm danger-outline" data-no-telemetry onClick={() => sendTestEvent("error")}>
            <Bug className="h-3.5 w-3.5" />
            Тест бага
          </button>
          <button type="button" className="sm" data-no-telemetry onClick={load}>
            <RefreshCw className={loading ? "h-3.5 w-3.5 animate-spin" : "h-3.5 w-3.5"} />
            Обновить
          </button>
          <button
            type="button"
            className="sm danger-outline"
            data-no-telemetry
            onClick={clearLogs}
            disabled={clearing || logs.length === 0}
          >
            <Trash2 className="h-3.5 w-3.5" />
            Очистить
          </button>
        </div>
      </div>

      {error && <div className="error">{error}</div>}

      {loading ? (
        <div className="card flex items-center justify-center gap-2 py-10 text-sm text-slate-500 dark:text-slate-400">
          <Loader2 className="h-4 w-4 animate-spin" />
          <span>Загрузка телеметрии…</span>
        </div>
      ) : filtered.length === 0 ? (
        <div className="card py-10 text-center text-sm text-slate-500 dark:text-slate-400">
          Событий по выбранным фильтрам пока нет
        </div>
      ) : isCompact ? (
        <div className="grid gap-2.5 sm:grid-cols-2">
          {filtered.map((l) => {
            const meta = LEVEL_META[l.level] ?? LEVEL_META.info;
            const expanded = expandedId === l.id;
            const hasMeta = l.metadata && Object.keys(l.metadata).length > 0;
            const displayName = maskPii ? maskFullName(l.user_name) : (l.user_name ?? "Пользователь");
            return (
              <div key={l.id} className="card space-y-2.5 p-4">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex min-w-0 items-center gap-2">
                    <Avatar name={displayName} role={(l.user_role as Role) ?? "teacher"} size="sm" />
                    <div className="min-w-0">
                      <div className="truncate text-xs font-bold text-slate-900 dark:text-white">
                        {displayName}
                      </div>
                      <div className="truncate text-[11px] text-slate-500">{formatDateTime(l.created_at, tz)}</div>
                    </div>
                  </div>
                  <span className={`badge ${meta.cls}`}>{meta.label}</span>
                </div>

                <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                  <span className="inline-flex items-center gap-1 rounded bg-slate-100 px-2 py-0.5 font-medium text-slate-700 dark:bg-slate-800 dark:text-slate-300">
                    <Smartphone className="h-3 w-3" />
                    {l.platform ?? "—"}
                  </span>
                  {l.route && (
                    <span className="rounded bg-blue-50 px-2 py-0.5 font-mono text-blue-700 dark:bg-blue-950/60 dark:text-blue-300">
                      {l.route}
                    </span>
                  )}
                  <span className="font-mono text-slate-500">{l.event_name}</span>
                </div>

                <div className="text-xs text-slate-700 dark:text-slate-200">{l.message ?? "—"}</div>

                {hasMeta && (
                  <div>
                    <button
                      type="button"
                      className="sm w-full justify-between"
                      onClick={() => setExpandedId(expanded ? null : l.id)}
                    >
                      <span>Детали / Stack trace</span>
                      {expanded ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
                    </button>
                    {expanded && (
                      <pre className="mt-2 max-h-48 overflow-auto rounded-lg bg-slate-950 p-2.5 text-[11px] text-slate-100">
                        {JSON.stringify(l.metadata, null, 2)}
                      </pre>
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
                <th>Время ({tz})</th>
                <th>Пользователь</th>
                <th>Устройство</th>
                <th>Страница</th>
                <th>Уровень</th>
                <th>Событие и описание</th>
                <th>Детали</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((l) => {
                const meta = LEVEL_META[l.level] ?? LEVEL_META.info;
                const expanded = expandedId === l.id;
                const hasMeta = l.metadata && Object.keys(l.metadata).length > 0;
                const displayName = maskPii ? maskFullName(l.user_name) : (l.user_name ?? "Пользователь");
                const displayEmail = maskPii ? maskEmail(l.user_email) : (l.user_email ?? "—");
                return (
                  <tr key={l.id}>
                    <td className="tabular-nums whitespace-nowrap text-xs">{formatDateTime(l.created_at, tz)}</td>
                    <td>
                      <div className="flex items-center gap-2">
                        <Avatar name={displayName} role={(l.user_role as Role) ?? "teacher"} size="sm" />
                        <div className="min-w-0">
                          <div className="text-xs font-bold text-slate-900 dark:text-white">
                            {displayName}
                          </div>
                          <div className="text-[11px] text-slate-500">
                            {l.user_role ?? "—"} • {displayEmail}
                          </div>
                        </div>
                      </div>
                    </td>
                    <td className="text-xs">
                      <div className="font-medium">{l.platform ?? "—"}</div>
                      <div className="text-[11px] text-slate-500">{l.device_info ?? ""}</div>
                    </td>
                    <td className="font-mono text-xs text-blue-700 dark:text-blue-300">{l.route ?? "—"}</td>
                    <td>
                      <span className={`badge ${meta.cls}`}>
                        {l.level === "error" ? (
                          <Bug className="h-3 w-3" />
                        ) : l.level === "warn" ? (
                          <AlertTriangle className="h-3 w-3" />
                        ) : (
                          <Info className="h-3 w-3" />
                        )}
                        {meta.label}
                      </span>
                    </td>
                    <td className="max-w-md text-xs">
                      <div className="font-mono text-[11px] text-slate-500">{l.event_name}</div>
                      <div className="font-medium text-slate-900 dark:text-white">{l.message ?? "—"}</div>
                      {expanded && hasMeta && (
                        <pre className="mt-2 max-h-48 overflow-auto rounded-lg bg-slate-950 p-2.5 text-[11px] text-slate-100">
                          {JSON.stringify(l.metadata, null, 2)}
                        </pre>
                      )}
                    </td>
                    <td>
                      {hasMeta ? (
                        <button type="button" className="sm" onClick={() => setExpandedId(expanded ? null : l.id)}>
                          {expanded ? "Скрыть" : "JSON"}
                        </button>
                      ) : (
                        <span className="muted text-xs">—</span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </PageTransition>
  );
}
