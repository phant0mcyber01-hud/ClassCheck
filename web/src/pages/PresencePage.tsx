import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import {
  ArrowUpRight,
  Check,
  CheckCircle2,
  Clock,
  Loader2,
  Plus,
  RefreshCw,
  Search,
  X,
} from "lucide-react";
import { useAuth } from "../auth";
import { LogEditModal, type EditModalMode } from "../components/LogAuditModal";
import { supabase } from "../supabase";
import type { AttendanceRequest, PresenceRow, Profile } from "../types";
import { formatTime, humanError, todayInTz } from "../utils";

type FilterKind = "all" | "late" | "absent";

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

function formatRuLongDate(isoDate: string): string {
  const [y, m, d] = isoDate.split("-").map(Number);
  if (!y || !m || !d) return isoDate;
  const dt = new Date(Date.UTC(y, m - 1, d));
  const s = dt.toLocaleDateString("ru-RU", { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" });
  return s.charAt(0).toUpperCase() + s.slice(1);
}

function reqBadgeMeta(req: AttendanceRequest): { label: string; cls: string } {
  if (req.request_type === "manual_checkin") return { label: "Ручная отметка", cls: "badge info" };
  if (req.request_type === "late_reason") return { label: "Опоздание", cls: "badge late" };
  return {
    label: req.sub_kind === "later" ? "Придёт позже" : "Отсутствие",
    cls: "badge neutral",
  };
}

export default function PresencePage() {
  const { school } = useAuth();
  const s = school!;
  const tz = s.timezone;
  const today = todayInTz(tz);

  const [date, setDate] = useState(today);
  const [rows, setRows] = useState<PresenceRow[]>([]);
  const [staff, setStaff] = useState<Profile[]>([]);
  const [requests, setRequests] = useState<AttendanceRequest[]>([]);
  const [filter, setFilter] = useState<FilterKind>("all");
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [modal, setModal] = useState<EditModalMode | null>(null);

  const [reviewingId, setReviewingId] = useState<string | null>(null);
  const [rejectingId, setRejectingId] = useState<string | null>(null);
  const [rejectComment, setRejectComment] = useState("");

  const staffMap = useMemo(() => Object.fromEntries(staff.map((u) => [u.id, u])), [staff]);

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
    const [presRes, reqRes] = await Promise.all([
      supabase.rpc("get_presence", { p_date: targetDate }),
      supabase
        .from("attendance_requests")
        .select("*")
        .order("created_at", { ascending: false })
        .limit(60),
    ]);

    if (presRes.error) setError(humanError(presRes.error));
    else {
      setError(null);
      setRows((presRes.data ?? []) as PresenceRow[]);
    }

    if (!reqRes.error && reqRes.data) {
      setRequests(reqRes.data as AttendanceRequest[]);
    }
    setLoading(false);
  }, [date, today]);

  useEffect(() => {
    setLoading(true);
    void load();
  }, [load]);

  const realtimeTimerRef = useRef<number | null>(null);

  useEffect(() => {
    const schedule = () => {
      if (realtimeTimerRef.current !== null) window.clearTimeout(realtimeTimerRef.current);
      realtimeTimerRef.current = window.setTimeout(() => {
        realtimeTimerRef.current = null;
        void load();
      }, 350);
    };

    const channel = supabase
      .channel("presence-and-requests-realtime")
      .on("postgres_changes", { event: "*", schema: "public", table: "attendance_logs" }, schedule)
      .on("postgres_changes", { event: "*", schema: "public", table: "attendance_requests" }, schedule)
      .subscribe();

    return () => {
      if (realtimeTimerRef.current !== null) window.clearTimeout(realtimeTimerRef.current);
      void supabase.removeChannel(channel);
    };
  }, [load]);

  async function handleReview(reqId: string, status: "approved" | "rejected", comment?: string) {
    setReviewingId(reqId);
    setError(null);
    const { error } = await supabase.rpc("admin_review_request", {
      p_request_id: reqId,
      p_status: status,
      p_admin_comment: comment?.trim() || null,
    });
    setReviewingId(null);
    setRejectingId(null);
    setRejectComment("");
    if (error) {
      setError(humanError(error));
    } else {
      await load();
    }
  }

  const pendingRequests = useMemo(() => requests.filter((r) => r.status === "pending"), [requests]);
  const recentReviewed = useMemo(
    () => requests.filter((r) => r.status !== "pending").slice(0, 4),
    [requests],
  );

  const counts = useMemo(() => {
    let came = 0;
    let late = 0;
    let absent = 0;
    for (const r of rows) {
      if (r.status === "absent") absent++;
      else came++;
      if (r.status === "late" || r.is_late) late++;
    }
    return { total: rows.length, came, late, absent };
  }, [rows]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return rows.filter((r) => {
      if (filter === "late" && r.status !== "late" && !r.is_late) return false;
      if (filter === "absent" && r.status !== "absent") return false;
      if (q && !r.full_name.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [rows, filter, search]);

  return (
    <div className="flex flex-col gap-6">
      {/* Blue Gradient Hero (01-today) */}
      <section className="flex flex-wrap items-end justify-between gap-4">
        <div className="flex flex-col gap-2">
          <div className="flex flex-wrap items-center gap-2.5 text-[15px] text-[#DCE5FF]">
            <span>{formatRuLongDate(date)}</span>
            <span>·</span>
            <span>начало в {s.work_start_time.slice(0, 5)}</span>
          </div>
          <h1 className="m-0 text-[32px] font-bold leading-tight tracking-[-0.03em] text-white sm:text-[42px] tabular-nums">
            {counts.came} из {counts.total} учителей пришли
          </h1>
          <div className="mt-1 flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setFilter(filter === "late" ? "all" : "late")}
              className="sm h-9 rounded-full border-0 bg-[#FFF4E0] px-3.5 text-[14px] font-semibold text-[#7A4A00] hover:bg-[#FEE9C3]"
            >
              {counts.late} опоздали
            </button>
            <button
              type="button"
              onClick={() => setFilter(filter === "absent" ? "all" : "absent")}
              className="sm h-9 rounded-full border-0 bg-white/20 px-3.5 text-[14px] font-semibold text-white hover:bg-white/30"
            >
              {counts.absent} ещё нет
            </button>
            {pendingRequests.length > 0 && (
              <span className="inline-flex h-9 items-center rounded-full bg-[#F06A1D] px-3.5 text-[14px] font-semibold text-white shadow-sm">
                {pendingRequests.length} ждут решения
              </span>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <input
            type="date"
            aria-label="Дата"
            value={date}
            onChange={(e) => {
              if (e.target.value) setDate(e.target.value);
            }}
            className="h-11 rounded-[14px] border-white/25 bg-white/15 px-3 text-[14px] font-medium text-white [color-scheme:dark]"
          />
          <button
            type="button"
            onClick={() => void load()}
            title="Обновить"
            className="h-11 rounded-[14px] border-white/25 bg-white/15 px-3.5 text-white hover:bg-white/25"
          >
            <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} />
          </button>
          <button
            type="button"
            onClick={() => setModal({ kind: "create", defaultDate: date })}
            className="h-11 rounded-[14px] border-0 bg-white px-4 text-[15px] font-semibold text-[#111318] shadow-sm hover:bg-[#F5F7FB]"
          >
            <Plus className="h-4 w-4" />
            Отметка
          </button>
        </div>
      </section>

      {error && <div className="error">{error}</div>}

      {/* 2-Column Main Content (01-today) */}
      <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-12">
        {/* Left: Учителя сегодня */}
        <section className="cg-card overflow-hidden p-5 lg:col-span-7">
          <div className="flex flex-wrap items-center justify-between gap-3 pb-4">
            <h2 className="m-0 text-[20px] font-bold text-[#111318] dark:text-white">
              Учителя сегодня
            </h2>

            {/* Filter Pills */}
            <div className="flex flex-wrap items-center gap-1 rounded-full bg-[#F1F2F5] p-1 dark:bg-slate-800">
              {(
                [
                  ["all", `Все · ${counts.total}`],
                  ["late", `Опоздали · ${counts.late}`],
                  ["absent", `Нет · ${counts.absent}`],
                ] as const
              ).map(([id, label]) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => setFilter(id)}
                  className={
                    filter === id
                      ? "sm h-8 rounded-full border-0 bg-white px-3 text-[13px] font-semibold text-[#111318] shadow-sm hover:bg-white dark:bg-slate-900 dark:text-white"
                      : "sm h-8 rounded-full border-0 bg-transparent px-3 text-[13px] font-medium text-[#5A606C] hover:text-[#111318] dark:text-slate-300"
                  }
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          {/* Search input */}
          <div className="relative mb-3">
            <Search
              aria-hidden="true"
              className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#5A606C]"
            />
            <input
              type="text"
              placeholder="Найти учителя по фамилии…"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="h-11 w-full rounded-[14px] pl-10 text-[15px]"
            />
          </div>

          {loading ? (
            <div className="flex items-center justify-center gap-2 py-12 text-[14px] text-[#5A606C]">
              <Loader2 className="h-5 w-5 animate-spin text-[#2D5BEF]" />
              <span>Загрузка списка…</span>
            </div>
          ) : filtered.length === 0 ? (
            <div className="py-12 text-center text-[15px] text-[#5A606C] dark:text-slate-400">
              Нет сотрудников по выбранному фильтру
            </div>
          ) : (
            <div className="divide-y divide-[#EEF0F4] dark:divide-slate-800">
              {filtered.map((r) => {
                const statusBadge =
                  r.status === "in_school"
                    ? { label: "Вовремя", cls: "badge ok" }
                    : r.status === "late"
                      ? { label: "Опоздал", cls: "badge late" }
                      : r.status === "finished"
                        ? { label: "Ушёл", cls: "badge neutral" }
                        : { label: "Нет в школе", cls: "badge err" };

                return (
                  <div
                    key={r.user_id}
                    className="flex flex-wrap items-center justify-between gap-3 py-3"
                  >
                    <div className="flex min-w-0 flex-1 items-center gap-3">
                      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#EEF2FE] text-[13px] font-bold text-[#2D5BEF] dark:bg-blue-950/60 dark:text-blue-300">
                        {initialsOf(r.full_name)}
                      </span>
                      <div className="min-w-0">
                        <div className="truncate text-[15px] font-semibold text-[#111318] dark:text-white">
                          {r.full_name}
                        </div>
                        <div className="flex items-center gap-2 text-[13px] text-[#5A606C] tabular-nums dark:text-slate-400">
                          <span>
                            {r.first_in
                              ? `Приход ${formatTime(r.first_in, tz)}${r.last_out ? ` · Уход ${formatTime(r.last_out, tz)}` : ""}`
                              : "Отметки ещё нет"}
                          </span>
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
                      <span className={statusBadge.cls}>{statusBadge.label}</span>
                      <button
                        type="button"
                        onClick={() =>
                          setModal({ kind: "create", defaultUserId: r.user_id, defaultDate: date })
                        }
                        title="Внести отметку вручную"
                        className="sm h-8 rounded-[10px] px-2.5 text-[12px]"
                      >
                        +
                      </button>
                      <Link
                        to={`/journal?user=${r.user_id}&date=${date}`}
                        title="Открыть журнал"
                        className="inline-flex h-8 w-8 items-center justify-center rounded-[10px] bg-[#F1F2F5] text-[#5A606C] no-underline hover:bg-[#EEF2FE] hover:text-[#2D5BEF] dark:bg-slate-800 dark:text-slate-300"
                      >
                        <ArrowUpRight className="h-4 w-4" />
                      </Link>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        {/* Right: Нужно ваше решение (Live Request Queue) */}
        <section className="cg-card p-5 lg:col-span-5">
          <div className="flex items-center justify-between gap-2 pb-4">
            <h2 className="m-0 text-[20px] font-bold text-[#111318] dark:text-white">
              Нужно ваше решение
            </h2>
            {pendingRequests.length > 0 && (
              <span className="inline-flex h-7 min-w-7 items-center justify-center rounded-full bg-[#FFF1E8] px-2.5 text-[13px] font-bold text-[#9A3A08]">
                {pendingRequests.length}
              </span>
            )}
          </div>

          {pendingRequests.length === 0 ? (
            <div className="flex flex-col items-center rounded-[18px] bg-[#F5F7FB] px-4 py-8 text-center dark:bg-slate-800/50">
              <CheckCircle2 className="h-8 w-8 text-[#1F9D5B]" />
              <div className="mt-2 text-[15px] font-semibold text-[#111318] dark:text-white">
                Все заявки разобраны
              </div>
              <p className="mb-0 mt-1 text-[13px] text-[#5A606C] dark:text-slate-400">
                Когда учитель попросит ручную отметку, укажет причину опоздания или предупредит об отсутствии — карточка появится здесь.
              </p>
            </div>
          ) : (
            <div className="flex flex-col gap-3">
              {pendingRequests.map((req) => {
                const teacher = staffMap[req.user_id];
                const meta = reqBadgeMeta(req);
                const isRejecting = rejectingId === req.id;
                const isBusy = reviewingId === req.id;

                return (
                  <div
                    key={req.id}
                    className="flex flex-col gap-3 rounded-[18px] border border-[#EEF0F4] bg-[#F9FAFD] p-4 dark:border-slate-700/80 dark:bg-slate-800/40"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <span className={meta.cls}>{meta.label}</span>
                        <div className="mt-1.5 text-[16px] font-bold text-[#111318] dark:text-white">
                          {teacher?.full_name || "Учитель"}
                        </div>
                        <div className="mt-0.5 flex items-center gap-1.5 text-[13px] text-[#5A606C] tabular-nums dark:text-slate-400">
                          <Clock className="h-3.5 w-3.5" />
                          <span>
                            {String(req.target_date).slice(0, 10).split("-").reverse().join(".")}
                            {req.target_time ? ` · ${String(req.target_time).slice(0, 5)}` : ""}
                          </span>
                        </div>
                      </div>
                    </div>

                    <div className="rounded-[12px] bg-white px-3 py-2.5 text-[14px] text-[#111318] dark:bg-slate-900 dark:text-slate-100">
                      <div className="font-medium">{req.reason}</div>
                      {req.comment && (
                        <div className="mt-1 text-[13px] text-[#5A606C] dark:text-slate-400">
                          «{req.comment}»
                        </div>
                      )}
                    </div>

                    {isRejecting ? (
                      <div className="flex flex-col gap-2">
                        <input
                          type="text"
                          value={rejectComment}
                          onChange={(e) => setRejectComment(e.target.value)}
                          placeholder="Комментарий учителю (необязательно)…"
                          className="h-10 rounded-[12px] text-[14px]"
                        />
                        <div className="flex gap-2">
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => void handleReview(req.id, "rejected", rejectComment)}
                            className="danger sm h-10 flex-1 rounded-[12px]"
                          >
                            {isBusy ? <Loader2 className="h-4 w-4 animate-spin" /> : "Отклонить заявку"}
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setRejectingId(null);
                              setRejectComment("");
                            }}
                            className="secondary sm h-10 rounded-[12px]"
                          >
                            Отмена
                          </button>
                        </div>
                      </div>
                    ) : (
                      <div className="grid grid-cols-2 gap-2">
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => void handleReview(req.id, "approved")}
                          className="primary h-11 rounded-[14px] text-[14px] font-semibold"
                        >
                          {isBusy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Check className="h-4 w-4" />}
                          Подтвердить
                        </button>
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => {
                            setRejectingId(req.id);
                            setRejectComment("");
                          }}
                          className="secondary h-11 rounded-[14px] text-[14px] font-semibold text-[#9B2C2C]"
                        >
                          <X className="h-4 w-4" />
                          Отклонить
                        </button>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}

          {/* Recently reviewed compact log */}
          {recentReviewed.length > 0 && (
            <div className="mt-5 border-t border-[#EEF0F4] pt-4 dark:border-slate-800">
              <div className="mb-2.5 text-[13px] font-semibold text-[#5A606C] dark:text-slate-400">
                Недавно рассмотрено
              </div>
              <div className="space-y-2">
                {recentReviewed.map((req) => {
                  const teacher = staffMap[req.user_id];
                  return (
                    <div
                      key={req.id}
                      className="flex items-center justify-between gap-2 rounded-[12px] bg-[#F5F7FB] px-3 py-2 text-[13px] dark:bg-slate-800/50"
                    >
                      <div className="min-w-0">
                        <span className="font-semibold text-[#111318] dark:text-white">
                          {teacher?.full_name || "Учитель"}
                        </span>
                        <span className="ml-1.5 text-[#5A606C] dark:text-slate-400">· {req.reason}</span>
                      </div>
                      <span className={req.status === "approved" ? "badge ok" : "badge err"}>
                        {req.status === "approved" ? "Принято" : "Отклонено"}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </section>
      </div>

      {modal && (
        <LogEditModal
          mode={modal}
          staff={staff}
          tz={tz}
          onClose={() => setModal(null)}
          onSaved={() => {
            setModal(null);
            void load();
          }}
        />
      )}
    </div>
  );
}
