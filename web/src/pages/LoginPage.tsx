import { useState, type FormEvent } from "react";
import { motion } from "framer-motion";
import { AlertCircle, Eye, EyeOff, KeyRound, Loader2, Lock, LogIn, Mail, Moon, ShieldCheck, Sun } from "lucide-react";
import { cn, useDesignVariant } from "../components/ui";
import { supabase } from "../supabase";
import { detectPlatform, logTelemetry } from "../telemetry";
import { humanError, maskEmail, detectIosInAppBrowser } from "../utils";

const PENDING_LOGIN_ERRORS_KEY = "classcheck_pending_login_errors";

export default function LoginPage({
  theme = "light",
  onToggleTheme,
}: {
  theme?: "light" | "dark";
  onToggleTheme?: () => void;
}) {
  const { variant } = useDesignVariant();
  const iosInApp = detectIosInAppBrowser();
  const [copiedUrl, setCopiedUrl] = useState(false);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    const cleanEmail = email.trim();
    const maskedEmail = maskEmail(cleanEmail);
    const { error } = await supabase.auth.signInWithPassword({ email: cleanEmail, password });
    if (error) {
      setError(humanError(error));
      try {
        const raw = sessionStorage.getItem(PENDING_LOGIN_ERRORS_KEY);
        const list = raw ? (JSON.parse(raw) as Record<string, unknown>[]) : [];
        list.push({
          email: maskedEmail,
          error: error.message,
          platform: detectPlatform(),
          ts: new Date().toISOString(),
        });
        sessionStorage.setItem(PENDING_LOGIN_ERRORS_KEY, JSON.stringify(list.slice(-5)));
      } catch {
        // ignore storage errors
      }
    } else {
      try {
        const raw = sessionStorage.getItem(PENDING_LOGIN_ERRORS_KEY);
        if (raw) {
          const prevErrors = JSON.parse(raw) as Record<string, unknown>[];
          for (const item of prevErrors) {
            await logTelemetry({
              level: "warn",
              eventName: "auth.previous_login_error",
              message: `Предыдущая неудачная попытка входа (${String(item.email ?? "")}): ${String(item.error ?? "")}`,
              route: "/login",
              metadata: item,
            });
          }
          sessionStorage.removeItem(PENDING_LOGIN_ERRORS_KEY);
        }
      } catch {
        // ignore telemetry flush failure
      }
      void logTelemetry({
        level: "info",
        eventName: "auth.login_success",
        message: `Успешный вход: ${maskedEmail}`,
        route: "/login",
        metadata: { email: maskedEmail, platform: detectPlatform() },
      });
    }
    setBusy(false);
  }

  const badgeGradient =
    variant === "minimal"
      ? "from-indigo-500 to-violet-600"
      : "from-[#0f2547] via-[#1e3a8a] to-[#2563eb]";

  const glowColor =
    variant === "minimal"
      ? "from-indigo-400/25 via-violet-300/20 to-sky-400/20 dark:from-indigo-500/20 dark:via-violet-500/15 dark:to-sky-500/10"
      : "from-blue-600/25 via-sky-400/20 to-indigo-500/15 dark:from-blue-500/20 dark:via-indigo-500/15 dark:to-sky-500/10";

  const topLine = variant === "minimal" ? "via-indigo-500" : "via-blue-600";

  return (
    <div className="relative flex min-h-[100dvh] flex-col items-center justify-center overflow-hidden bg-slate-50 p-4 sm:p-6 dark:bg-slate-950">
      <div className="bg-grid-pattern pointer-events-none absolute inset-0 opacity-70" />
      {onToggleTheme && (
        <button
          type="button"
          onClick={onToggleTheme}
          aria-label={theme === "light" ? "Включить тёмную тему" : "Включить светлую тему"}
          title={theme === "light" ? "Тёмная тема" : "Светлая тема"}
          className="sm fixed right-4 top-4 z-20 h-9 w-9 rounded-full bg-white/90 p-0 shadow-sm backdrop-blur dark:border-slate-700 dark:bg-slate-900/90 dark:text-slate-200"
        >
          {theme === "light" ? <Moon className="h-4 w-4" /> : <Sun className="h-4 w-4" />}
        </button>
      )}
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
          "relative z-10 w-full max-w-[430px] border border-blue-200/80 bg-white/95 p-6 shadow-xl backdrop-blur-md sm:p-7 dark:border-slate-700/80 dark:bg-slate-900/95 dark:shadow-2xl dark:shadow-blue-950/40",
          variant === "minimal" ? "rounded-3xl" : "rounded-lg",
        )}
      >
        <span
          className={cn(
            "pointer-events-none absolute inset-x-8 top-0 h-[3px] rounded-full bg-gradient-to-r from-transparent to-transparent",
            topLine,
          )}
        />

        <div className="mb-6 flex flex-col items-center text-center">
          <span
            className={cn(
              "mb-3 inline-flex h-12 w-12 items-center justify-center bg-gradient-to-br text-white shadow-sm",
              variant === "minimal" ? "rounded-2xl" : "rounded-lg",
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
          {iosInApp && (
            <div className="rounded-lg border border-amber-300 bg-amber-50 p-3 text-xs text-amber-950 dark:border-amber-800/70 dark:bg-amber-950/40 dark:text-amber-100">
              <div className="font-semibold">Вы открыли ссылку внутри {iosInApp} на iPhone</div>
              <p className="mt-1 opacity-90">
                Для работы Face ID, паролей iCloud и установки на экран откройте эту ссылку в <strong>Safari</strong>.
              </p>
              <button
                type="button"
                className="secondary sm mt-2"
                onClick={() => {
                  void navigator.clipboard?.writeText(window.location.href).then(() => {
                    setCopiedUrl(true);
                    setTimeout(() => setCopiedUrl(false), 2000);
                  });
                }}
              >
                {copiedUrl ? "Ссылка скопирована — вставьте в Safari" : "Скопировать ссылку для Safari"}
              </button>
            </div>
          )}

          <label htmlFor="login-email">
            Email
            <div className="relative">
              <Mail aria-hidden="true" className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                id="login-email"
                name="email"
                type="email"
                autoComplete="username"
                inputMode="email"
                autoCapitalize="none"
                autoCorrect="off"
                spellCheck={false}
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                placeholder="zavuch@school.ru"
                className="w-full pl-10"
              />
            </div>
          </label>

          <label htmlFor="login-password">
            Пароль
            <div className="relative">
              <Lock aria-hidden="true" className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                id="login-password"
                name="password"
                type={showPassword ? "text" : "password"}
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                placeholder="••••••••"
                className="w-full pl-10 pr-11"
              />
              <button
                type="button"
                aria-label={showPassword ? "Скрыть пароль" : "Показать пароль"}
                onClick={() => setShowPassword((v) => !v)}
                className="absolute right-1.5 top-1/2 -translate-y-1/2 border-0 bg-transparent p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600 dark:hover:bg-slate-800 dark:hover:text-slate-200"
              >
                {showPassword ? <EyeOff className="h-4 w-4" aria-hidden="true" /> : <Eye className="h-4 w-4" aria-hidden="true" />}
              </button>
            </div>
          </label>

          {error && (
            <motion.div
              role="alert"
              aria-live="polite"
              initial={{ opacity: 0, y: -4 }}
              animate={{ opacity: 1, y: 0 }}
              className="error flex items-center gap-2"
            >
              <AlertCircle aria-hidden="true" className="h-4 w-4 shrink-0" />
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

        <div className="mt-5 flex items-center justify-center gap-2 border-t border-slate-200/80 pt-4 text-center text-[11.5px] text-slate-500 dark:border-slate-800 dark:text-slate-400">
          <KeyRound className="h-3.5 w-3.5 shrink-0 text-blue-600 dark:text-blue-400" />
          <span>Автозаполнение Face ID / Touch ID (iPhone) и менеджера паролей (Android)</span>
        </div>
      </motion.form>
    </div>
  );
}
