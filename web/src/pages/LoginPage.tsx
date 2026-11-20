import { useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import { motion } from "framer-motion";
import { AlertCircle, Loader2, Lock, LogIn, Mail, Presentation, ShieldCheck } from "lucide-react";
import { DESIGN_VARIANTS, cn, useDesignVariant } from "../components/ui";
import { supabase } from "../supabase";
import { humanError } from "../utils";

export default function LoginPage() {
  const { variant, setVariant } = useDesignVariant();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
    if (error) setError(humanError(error));
    setBusy(false);
  }

  const badgeGradient =
    variant === "academic"
      ? "from-[#0f2547] to-[#1e3a8a]"
      : variant === "minimal"
        ? "from-indigo-500 to-violet-600"
        : "from-emerald-500 to-teal-600";

  const glowColor =
    variant === "academic"
      ? "from-blue-900/20 via-amber-400/15 to-slate-400/15"
      : variant === "minimal"
        ? "from-indigo-400/25 via-violet-300/20 to-sky-400/20"
        : "from-emerald-400/25 via-teal-300/20 to-sky-400/20";

  const topLine =
    variant === "academic"
      ? "via-amber-500"
      : variant === "minimal"
        ? "via-indigo-500"
        : "via-emerald-500";

  return (
    <div className="relative flex min-h-screen flex-col items-center justify-center overflow-hidden bg-slate-50 p-6 dark:bg-slate-950">
      <div className="bg-grid-pattern pointer-events-none absolute inset-0 opacity-70" />
      <div
        className={cn(
          "pointer-events-none absolute -top-28 left-1/2 h-[420px] w-[720px] -translate-x-1/2 rounded-full bg-gradient-to-tr blur-3xl",
          glowColor,
        )}
      />

      <motion.form
        initial={{ opacity: 0, y: 14, scale: 0.98 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ duration: 0.32, ease: "easeOut" }}
        onSubmit={submit}
        className={cn(
          "relative z-10 w-full max-w-[430px] border border-slate-200/80 bg-white/90 p-7 shadow-xl backdrop-blur-md dark:border-slate-800 dark:bg-slate-900/90",
          variant === "academic" ? "rounded-lg" : variant === "minimal" ? "rounded-3xl" : "rounded-2xl",
        )}
      >
        <span
          className={cn(
            "pointer-events-none absolute inset-x-8 top-0 h-[2px] rounded-full bg-gradient-to-r from-transparent to-transparent",
            topLine,
          )}
        />

        <div className="mb-6 flex flex-col items-center text-center">
          <span
            className={cn(
              "mb-3 inline-flex h-12 w-12 items-center justify-center bg-gradient-to-br text-white shadow-sm",
              variant === "academic" ? "rounded-lg" : "rounded-2xl",
              badgeGradient,
            )}
          >
            <ShieldCheck className="h-6 w-6" />
          </span>
          <h1 className="m-0 text-xl font-bold tracking-tight text-slate-900 dark:text-white">Школьный Табель</h1>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Автоматизированная система учёта рабочего времени
          </p>
        </div>

        <div className="space-y-4">
          <label>
            Email
            <div className="relative">
              <Mail className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                autoFocus
                placeholder="zavuch@school.ru"
                className="w-full pl-10"
              />
            </div>
          </label>

          <label>
            Пароль
            <div className="relative">
              <Lock className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                placeholder="••••••••"
                className="w-full pl-10"
              />
            </div>
          </label>

          {error && (
            <motion.div
              initial={{ opacity: 0, y: -4 }}
              animate={{ opacity: 1, y: 0 }}
              className="error flex items-center gap-2"
            >
              <AlertCircle className="h-4 w-4 shrink-0" />
              <span>{error}</span>
            </motion.div>
          )}

          <button className="primary w-full py-2.5 text-sm font-semibold" disabled={busy}>
            {busy ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                Вход…
              </>
            ) : (
              <>
                <LogIn className="h-4 w-4" />
                Войти в панель
              </>
            )}
          </button>
        </div>

        <div className="mt-5 border-t border-slate-200/80 pt-4 dark:border-slate-800">
          <div className="mb-2 flex items-center justify-between gap-1 text-[11px] font-medium text-slate-400">
            <span>Вариант оформления:</span>
            <div className="flex gap-1">
              {DESIGN_VARIANTS.map((v) => (
                <button
                  key={v.id}
                  type="button"
                  onClick={() => setVariant(v.id)}
                  className={cn(
                    "sm h-6 px-2 text-[11px]",
                    variant === v.id
                      ? "border-slate-900 bg-slate-900 text-white dark:border-white dark:bg-white dark:text-slate-900"
                      : "text-slate-500",
                  )}
                >
                  {v.num}
                </button>
              ))}
            </div>
          </div>

          <Link
            to="/demo"
            className="flex w-full items-center justify-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-700 no-underline transition hover:bg-slate-100 dark:border-slate-800 dark:bg-slate-800/60 dark:text-slate-200 dark:hover:bg-slate-800"
          >
            <Presentation className="h-4 w-4 text-amber-500" />
            <span>Открыть презентацию 3 вариантов дизайна для заказчика</span>
          </Link>
        </div>
      </motion.form>
    </div>
  );
}
