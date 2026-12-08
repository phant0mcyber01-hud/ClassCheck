import { useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { ArrowLeft, Check, Loader2 } from "lucide-react";
import { useAuth } from "../auth";
import { supabase } from "../supabase";
import { humanError, todayInTz } from "../utils";

const LATE_REASONS = [
  "Транспорт, пробки",
  "Семейные обстоятельства",
  "По работе школы",
  "Другое",
];

function formatRuDateShort(isoDate: string): string {
  const parts = isoDate.split("-");
  if (parts.length !== 3) return isoDate;
  const dt = new Date(Date.UTC(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2])));
  return dt.toLocaleDateString("ru-RU", { day: "numeric", month: "long", timeZone: "UTC" });
}

export default function LateReasonPage() {
  const { school } = useAuth();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const tz = school!.timezone;

  const targetDate = params.get("date") || todayInTz(tz);
  const arrivalTime = params.get("time") || "";
  const lateMins = params.get("late") || "";

  const [picked, setPicked] = useState<number | null>(null);
  const [comment, setComment] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState(false);

  async function submit() {
    if (picked === null || busy) return;
    setBusy(true);
    setError(null);
    const { error } = await supabase.rpc("submit_attendance_request", {
      p_request_type: "late_reason",
      p_reason: LATE_REASONS[picked],
      p_target_date: targetDate,
      p_target_time: arrivalTime && /^\d{2}:\d{2}$/.test(arrivalTime) ? arrivalTime : null,
      p_sub_kind: null,
      p_comment: comment.trim() || null,
    });
    setBusy(false);
    if (error) {
      setError(humanError(error));
    } else {
      setSent(true);
    }
  }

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
          Почему опоздали?
        </h1>
      </div>

      {!sent ? (
        <div className="mt-5 flex flex-1 flex-col gap-5">
          {/* Summary card */}
          <div className="flex items-center justify-between gap-3 rounded-[18px] bg-[#FFF4E0] px-4 py-3.5 text-[#7A4A00] dark:bg-amber-950/40 dark:text-amber-200">
            <div className="flex flex-col gap-0.5">
              <span className="text-[16px] font-semibold">
                {arrivalTime ? `Приход в ${arrivalTime}` : `Дата: ${formatRuDateShort(targetDate)}`}
              </span>
              <span className="text-[14px] opacity-90">
                {formatRuDateShort(targetDate)} · начало в {school!.work_start_time.slice(0, 5)}
              </span>
            </div>
            {lateMins && (
              <span className="rounded-full bg-[#F2A516]/25 px-3 py-1 text-[13px] font-bold">
                +{lateMins} мин
              </span>
            )}
          </div>

          {/* Radio reason options */}
          <div className="flex flex-col gap-2.5" role="radiogroup" aria-label="Причина опоздания">
            {LATE_REASONS.map((label, i) => {
              const active = picked === i;
              return (
                <button
                  key={label}
                  type="button"
                  role="radio"
                  aria-checked={active}
                  onClick={() => setPicked(i)}
                  className={
                    active
                      ? "flex h-[60px] w-full items-center justify-start gap-3.5 rounded-[16px] border-2 border-[#2D5BEF] bg-[#EEF2FE] px-4 text-left text-[17px] font-medium text-[#111318] hover:bg-[#EEF2FE] dark:bg-blue-950/50 dark:text-white"
                      : "flex h-[60px] w-full items-center justify-start gap-3.5 rounded-[16px] border border-[#DDE1E8] bg-white px-4 text-left text-[17px] font-medium text-[#111318] hover:bg-[#F8F9FB] dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                  }
                >
                  <span
                    className={
                      active
                        ? "h-[22px] w-[22px] shrink-0 rounded-full border-[7px] border-[#2D5BEF] bg-white"
                        : "h-[22px] w-[22px] shrink-0 rounded-full border-2 border-[#B8BFCC] bg-transparent"
                    }
                  />
                  <span>{label}</span>
                </button>
              );
            })}
          </div>

          <label className="gap-2">
            <span className="text-[15px] font-medium text-[#3A3F4B] dark:text-slate-300">
              Если хотите, напишите коротко (необязательно)
            </span>
            <textarea
              rows={3}
              value={comment}
              onChange={(e) => setComment(e.target.value)}
              placeholder="Например, задержался автобус…"
              className="rounded-[16px] border-[#DDE1E8] p-3.5 text-[16px]"
            />
          </label>

          {error && <div className="error">{error}</div>}

          <button
            type="button"
            disabled={picked === null || busy}
            onClick={submit}
            className={
              picked !== null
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
            Отправлено
          </h2>
          <p className="mt-2.5 max-w-[300px] text-[16px] leading-relaxed text-[#5A606C] dark:text-slate-400">
            Администратор увидит причину «{picked !== null ? LATE_REASONS[picked] : ""}» и ответит. Статус будет виден в разделе «История».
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
              Открыть историю
            </Link>
          </div>
        </div>
      )}
    </div>
  );
}
