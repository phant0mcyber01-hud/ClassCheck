import { useState, type FormEvent } from "react";
import { motion } from "framer-motion";
import { AlertCircle, Loader2, Lock, LogIn, Mail, ShieldCheck } from "lucide-react";
import { supabase } from "../supabase";
import { humanError } from "../utils";

export default function LoginPage() {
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

  return (
    <div className="relative flex min-h-screen items-center justify-center overflow-hidden bg-slate-50 p-6 dark:bg-slate-950">
      <div className="bg-grid-pattern pointer-events-none absolute inset-0 opacity-70" />
      <div className="pointer-events-none absolute -top-28 left-1/2 h-[420px] w-[720px] -translate-x-1/2 rounded-full bg-gradient-to-tr from-emerald-400/25 via-teal-300/20 to-sky-400/20 blur-3xl" />

      <motion.form
        initial={{ opacity: 0, y: 14, scale: 0.98 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ duration: 0.32, ease: "easeOut" }}
        onSubmit={submit}
        className="relative z-10 w-full max-w-[420px] rounded-2xl border border-slate-200/80 bg-white/90 p-7 shadow-xl backdrop-blur-md dark:border-slate-800 dark:bg-slate-900/90"
      >
        <span className="pointer-events-none absolute inset-x-8 top-0 h-[2px] rounded-full bg-gradient-to-r from-transparent via-emerald-500 to-transparent" />

        <div className="mb-6 flex flex-col items-center text-center">
          <span className="mb-3 inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-emerald-500 to-teal-600 text-white shadow-glow">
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
      </motion.form>
    </div>
  );
}
