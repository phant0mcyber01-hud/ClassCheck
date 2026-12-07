import { useState, type FormEvent } from "react";
import { motion } from "framer-motion";
import { AlertCircle, Eye, EyeOff, KeyRound, Loader2, Lock, LogIn, Mail, Moon, Sun } from "lucide-react";
import { ClassGateLogo } from "../components/ClassGateLogo";
import { supabase } from "../supabase";
import { detectPlatform, logTelemetry } from "../telemetry";
import { detectIosInAppBrowser, humanError, maskEmail } from "../utils";

const PENDING_LOGIN_ERRORS_KEY = "classcheck_pending_login_errors";

export default function LoginPage({
  theme = "light",
  onToggleTheme,
}: {
  theme?: "light" | "dark";
  onToggleTheme?: () => void;
}) {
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

  return (
    <div className="cg-admin-shell relative flex min-h-[100dvh] flex-col items-center justify-center px-4 pb-[max(1.5rem,env(safe-area-inset-bottom))] pt-[max(1.5rem,env(safe-area-inset-top))]">
      {onToggleTheme && (
        <button
          type="button"
          onClick={onToggleTheme}
          aria-label={theme === "light" ? "Включить тёмную тему" : "Включить светлую тему"}
          title={theme === "light" ? "Тёмная тема" : "Светлая тема"}
          className="sm fixed right-4 top-[max(1rem,env(safe-area-inset-top))] z-20 h-11 w-11 rounded-full border-white/25 bg-white/20 p-0 text-white backdrop-blur-sm hover:bg-white/30"
        >
          {theme === "light" ? <Moon className="h-4 w-4" /> : <Sun className="h-4 w-4" />}
        </button>
      )}

      <div className="mb-6 flex flex-col items-center text-center text-white">
        <div className="mb-3 flex items-center gap-3">
          <ClassGateLogo size={46} />
          <span className="text-[28px] font-bold tracking-tight">ClassGate</span>
        </div>
        <p className="m-0 text-[15px] text-[#DCE5FF]">Учёт посещаемости учителей школы</p>
      </div>

      <motion.form
        initial={{ opacity: 0, y: 14, scale: 0.98 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ duration: 0.28, ease: "easeOut" }}
        onSubmit={submit}
        className="cg-card relative z-10 w-full max-w-[420px] p-6 sm:p-7"
      >
        <div className="mb-5">
          <h1 className="m-0 text-[22px] font-bold tracking-tight text-[#111318] dark:text-white">
            Вход в систему
          </h1>
          <p className="mt-1 text-[14px] text-[#5A606C] dark:text-slate-400">
            Введите корпоративную почту и пароль, выданные администратором школы
          </p>
        </div>

        <div className="space-y-4">
          {iosInApp && (
            <div className="rounded-[16px] border border-[#F2A516]/40 bg-[#FFF4E0] p-3.5 text-[13px] text-[#7A4A00] dark:border-amber-800/70 dark:bg-amber-950/40 dark:text-amber-100">
              <div className="font-semibold">Вы открыли ссылку внутри {iosInApp}</div>
              <p className="mt-1 opacity-90">
                На iPhone камера и GPS стабильно работают в <strong>Safari</strong>. Скопируйте ссылку и откройте её в Safari.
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
              <Mail aria-hidden="true" className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#5A606C]" />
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
                placeholder="teacher@school.local"
                className="h-12 w-full pl-10"
              />
            </div>
          </label>

          <label htmlFor="login-password">
            Пароль
            <div className="relative">
              <Lock aria-hidden="true" className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#5A606C]" />
              <input
                id="login-password"
                name="password"
                type={showPassword ? "text" : "password"}
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                placeholder="••••••••"
                className="h-12 w-full pl-10 pr-11"
              />
              <button
                type="button"
                aria-label={showPassword ? "Скрыть пароль" : "Показать пароль"}
                onClick={() => setShowPassword((v) => !v)}
                className="sm absolute right-1.5 top-1/2 h-9 w-9 -translate-y-1/2 border-0 bg-transparent p-0 text-[#5A606C] hover:bg-[#F1F2F5] dark:hover:bg-slate-800"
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

          <button className="primary h-[56px] w-full rounded-[18px] text-[17px] font-semibold" disabled={busy}>
            {busy ? (
              <>
                <Loader2 className="h-5 w-5 animate-spin" />
                Вход…
              </>
            ) : (
              <>
                <LogIn className="h-5 w-5" />
                Войти
              </>
            )}
          </button>
        </div>

        <div className="mt-5 flex items-center justify-center gap-2 border-t border-[#EEF0F4] pt-4 text-center text-[13px] text-[#5A606C] dark:border-slate-800 dark:text-slate-400">
          <KeyRound className="h-4 w-4 shrink-0 text-[#2D5BEF] dark:text-blue-400" />
          <span>Камера + GPS · работает на iPhone, Android и ПК</span>
        </div>
      </motion.form>
    </div>
  );
}
