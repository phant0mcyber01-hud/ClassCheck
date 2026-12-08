import { useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { ArrowLeft, Check, Loader2 } from "lucide-react";
import { useAuth } from "../auth";
import { supabase } from "../supabase";
import { humanError, todayInTz } from "../utils";

const ABSENCE_REASONS = ["По болезни", "Отгул", "По работе школы", "Другое"];
const ARRIVAL_TIMES = ["09:00", "10:00", "11:00"];

function addDaysIso(isoDate: string, offset: number): string {
  const [y, m, d] = isoDate.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + offset));
  return dt.toISOString().slice(0, 10);
}

function formatDaySub(isoDate: string): string {
  const [y, m, d] = isoDate.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return dt.toLocaleDateString("ru-RU", { weekday: "short", day: "numeric", month: "short", timeZone: "UTC" });
}

export default function AbsenceNoticePage() {
  const { school } = useAuth();
  const navigate = useNavigate();
  const tz = school!.timezone;
  const today = useMemo(() => todayInTz(tz), [tz]);
  const tomorrow = useMemo(() => addDaysIso(today, 1), [today]);

  const [kind, setKind] = useState<"absent" | "later">("absent");
  const [dayChoice, setDayChoice] = useState<0 | 1 | 2>(0);
  const [customDate, setCustomDate] = useState(() => addDaysIso(today, 2));
  const [timeIdx, setTimeIdx] = useState(1);
  const [reasonIdx, setReasonIdx] = useState<number | null>(null);
  const [comment, setComment] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState(false);

  const selectedDate = dayChoice === 0 ? today : dayChoice === 1 ? tomorrow : customDate;
  const selectedTime = ARRIVAL_TIMES[timeIdx];
  const dayText = dayChoice === 0 ? "сегодня" : dayChoice === 1 ? "завтра" : selectedDate.split("-").reverse().join(".");

  async function submit() {
    if (reasonIdx === null || busy) return;
    setBusy(true);
    setError(null);
    const { error } = await supabase.rpc("submit_attendance_request", {
      p_request_type: "absence_notice",
      p_reason: ABSENCE_REASONS[reasonIdx],
      p_target_date: selectedDate,
      p_target_time: kind === "later" ? selectedTime : null,
      p_sub_kind: kind,
      p_comment: comment.trim() || null,
    });
    setBusy(false);
    if (error) {
      setError(humanError(error));
    } else {
      setSent(true);
    }
  }

  const chipCls = (on: boolean) =>
    on
      ? "rounded-[14px] border-2 border-[#2D5BEF] bg-[#EEF2FE] text-[#111318] hover:bg-[#EEF2FE] dark:bg-blue-950/50 dark:text-white"
      : "rounded-[14px] border border-[#DDE1E8] bg-white text-[#111318] hover:bg-[#F8F9FB] dark:border-slate-700 dark:bg-slate-900 dark:text-white";

  return (
    <div className="cg-safe-pt flex min-h-[100dvh] flex-col bg-white px-5 pb-8 dark:bg-[#070d1c]">
      <div className="flex items-center gap-3">
        <button
          type="button"
          onClick={() => navigate(-1)}
          aria-label="Назад"
          className="sm flex h-11 w-11 shrink-0 items-center justify-center rounded-full border-0 bg-[#F1F2F5] p-0 text-[#111318] hover:bg-[#E5E8EE] dark:bg-slate-800 dark:text-white"
        >
          <ArrowLeft className="h-5 w-5" />
        </button>
        <h1 className="m-0 text-[22px] font-bold tracking-tight text-[#111318] dark:text-white">
          Предупредить школу
        </h1>
      </div>

      {!sent ? (
        <div className="mt-5 flex flex-1 flex-col gap-5">
          {/* Segmented toggle */}
          <div className="grid grid-cols-2 gap-1 rounded-[18px] bg-[#F1F2F5] p-1 dark:bg-slate-800">
            {(
              [
                ["absent", "Не приду"],
                ["later", "Приду позже"],
              ] as const
            ).map(([id, label]) => (
              <button
                key={id}
                type="button"
                aria-pressed={kind === id}
                onClick={() => setKind(id)}
                className={
                  kind === id
                    ? "h-[50px] rounded-[14px] border-0 bg-[#2D5BEF] text-[16px] font-semibold text-white hover:bg-[#2D5BEF]"
                    : "h-[50px] rounded-[14px] border-0 bg-transparent text-[16px] font-semibold text-[#3A3F4B] hover:bg-black/5 dark:text-slate-300"
                }
              >
                {label}
              </button>
            ))}
          </div>

          {/* Day picker */}
          <div className="flex flex-col gap-2">
            <span className="text-[15px] font-semibold text-[#3A3F4B] dark:text-slate-300">Когда</span>
            <div className="grid grid-cols-3 gap-2">
              {[
                { top: "Сегодня", sub: formatDaySub(today), idx: 0 as const },
                { top: "Завтра", sub: formatDaySub(tomorrow), idx: 1 as const },
                { top: "Другой день", sub: "выбрать", idx: 2 as const },
              ].map((d) => (
                <button
                  key={d.top}
                  type="button"
                  onClick={() => setDayChoice(d.idx)}
                  className={`${chipCls(dayChoice === d.idx)} flex h-[64px] flex-col items-center justify-center gap-0.5 px-1.5`}
                >
                  <span className="text-[15px] font-semibold leading-tight">{d.top}</span>
                  <span className="text-[12px] text-[#5A606C] dark:text-slate-400">{d.sub}</span>
                </button>
              ))}
            </div>
            {dayChoice === 2 && (
              <input
                type="date"
                min={today}
                value={customDate}
                onChange={(e) => {
                  if (e.target.value) setCustomDate(e.target.value);
                }}
                className="mt-1 h-12 w-full rounded-[14px]"
              />
            )}
          </div>

          {/* Arrival time (if Приду позже) */}
          {kind === "later" && (
            <div className="flex flex-col gap-2">
              <span className="text-[15px] font-semibold text-[#3A3F4B] dark:text-slate-300">Во сколько придёте</span>
              <div className="grid grid-cols-3 gap-2">
                {ARRIVAL_TIMES.map((t, i) => (
                  <button
                    key={t}
                    type="button"
                    onClick={() => setTimeIdx(i)}
                    className={`${chipCls(timeIdx === i)} h-[52px] text-[16px] font-semibold tabular-nums`}
                  >
                    {t}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Reason chips */}
          <div className="flex flex-col gap-2">
            <span className="text-[15px] font-semibold text-[#3A3F4B] dark:text-slate-300">Причина</span>
            <div className="flex flex-wrap gap-2">
              {ABSENCE_REASONS.map((label, i) => (
                <button
                  key={label}
                  type="button"
                  onClick={() => setReasonIdx(i)}
                  className={`${chipCls(reasonIdx === i)} h-[48px] px-4 text-[15px] font-medium`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          {/* Optional comment */}
          <label className="gap-2">
            <span className="text-[15px] font-medium text-[#3A3F4B] dark:text-slate-300">
              Комментарий (необязательно)
            </span>
            <textarea
              rows={2}
              value={comment}
              onChange={(e) => setComment(e.target.value)}
              placeholder="Уточнение для завуча…"
              className="rounded-[16px] border-[#DDE1E8] p-3.5 text-[16px]"
            />
          </label>

          {error && <div className="error">{error}</div>}

          <button
            type="button"
            disabled={reasonIdx === null || busy}
            onClick={submit}
            className={
              reasonIdx !== null
                ? "primary mt-auto h-[64px] w-full rounded-[22px] text-[19px] font-semibold"
                : "mt-auto h-[64px] w-full rounded-[22px] border-0 bg-[#E4E7EE] text-[19px] font-semibold text-[#6B7180] dark:bg-slate-800 dark:text-slate-400"
            }
          >
            {busy ? <Loader2 className="h-5 w-5 animate-spin" /> : null}
            {busy ? "Отправляем…" : "Отправить администратору"}
          </button>
        </div>
      ) : (
        <div className="my-auto flex flex-col items-center py-12 text-center">
          <div className="cg-pop flex h-[92px] w-[92px] items-center justify-center rounded-full bg-[#EAF6EF] text-[#1F9D5B] dark:bg-emerald-950/60 dark:text-emerald-400">
            <Check className="h-11 w-11" strokeWidth={3} />
          </div>
          <h2 className="mb-0 mt-5 text-[28px] font-bold tracking-tight text-[#111318] dark:text-white">
            Школа предупреждена
          </h2>
          <p className="mt-2.5 max-w-[310px] text-[16px] leading-relaxed text-[#5A606C] dark:text-slate-400">
            {kind === "later"
              ? `Вы придёте ${dayText} к ${selectedTime}. Если администратор подтвердит, опоздание не засчитают.`
              : `Вас не будет ${dayText}. Если администратор подтвердит, день не засчитают как пропуск.`}
          </p>
          <div className="mt-8 flex w-full flex-col gap-2.5">
            <Link
              to="/checkin"
              className="flex h-[58px] w-full items-center justify-center rounded-[20px] bg-[#2D5BEF] text-[18px] font-semibold text-white no-underline shadow-[0_10px_24px_rgba(45,91,239,0.28)]"
            >
              На главную
            </Link>
            <Link
              to="/me"
              className="flex h-[52px] w-full items-center justify-center rounded-[18px] bg-[#F1F2F5] text-[16px] font-semibold text-[#111318] no-underline dark:bg-slate-800 dark:text-white"
            >
              Посмотреть статус в истории
            </Link>
          </div>
        </div>
      )}
    </div>
  );
}
