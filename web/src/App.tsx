import { Component, Suspense, lazy, useEffect, useRef, useState, type ErrorInfo, type ReactNode } from "react";
import { NavLink, Navigate, Route, Routes, useLocation, useNavigate } from "react-router-dom";
import { AnimatePresence, motion } from "framer-motion";
import {
  CalendarDays,
  Home,
  Loader2,
  LogOut,
  Menu,
  Moon,
  RefreshCw,
  ShieldAlert,
  Sun,
  User,
  X,
} from "lucide-react";
import { useAuth } from "./auth";
import { ClassGateLogo } from "./components/ClassGateLogo";
import { DesignVariantProvider, cn } from "./components/ui";
import { logTelemetry, useGlobalTelemetry } from "./telemetry";
import LoginPage from "./pages/LoginPage";

const PresencePage = lazy(() => import("./pages/PresencePage"));
const TimesheetPage = lazy(() => import("./pages/TimesheetPage"));
const JournalPage = lazy(() => import("./pages/JournalPage"));
const StaffPage = lazy(() => import("./pages/StaffPage"));
const SettingsPage = lazy(() => import("./pages/SettingsPage"));
const MyHistoryPage = lazy(() => import("./pages/MyHistoryPage"));
const CheckInPage = lazy(() => import("./pages/CheckInPage"));
const ProfilePage = lazy(() => import("./pages/ProfilePage"));
const LateReasonPage = lazy(() => import("./pages/LateReasonPage"));
const AbsenceNoticePage = lazy(() => import("./pages/AbsenceNoticePage"));
const DesignShowcasePage = lazy(() => import("./pages/DesignShowcasePage"));
const DeveloperPage = lazy(() => import("./pages/DeveloperPage"));
const AppsPage = lazy(() => import("./pages/AppsPage"));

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

class AppErrorBoundary extends Component<
  { children: ReactNode },
  { hasError: boolean; errorMessage: string | null }
> {
  state = { hasError: false, errorMessage: null as string | null };

  static getDerivedStateFromError(error: Error) {
    return { hasError: true, errorMessage: error.message || "Непредвиденная ошибка интерфейса" };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    void logTelemetry({
      level: "error",
      eventName: "error.react_boundary",
      message: error.message || "React render error",
      metadata: {
        stack: error.stack?.slice(0, 1000),
        componentStack: info.componentStack?.slice(0, 800),
      },
    });
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="center bg-grid-pattern">
          <div className="card narrow items-center text-center">
            <span className="inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-[#FDECEC] text-[#9B2C2C]">
              <ShieldAlert className="h-6 w-6" />
            </span>
            <h2 className="m-0 text-lg font-bold">Произошёл сбой отображения</h2>
            <p className="muted m-0 text-sm">
              Ошибка зафиксирована для разработчика. Перезагрузите экран, чтобы продолжить работу.
            </p>
            {this.state.errorMessage && (
              <div className="w-full rounded-xl bg-[#F1F2F5] px-3 py-2 text-xs text-[#5A606C] dark:bg-slate-800 dark:text-slate-300">
                {this.state.errorMessage}
              </div>
            )}
            <button type="button" className="primary w-full" onClick={() => window.location.reload()}>
              <RefreshCw className="h-4 w-4" />
              Перезагрузить страницу
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

export default function App() {
  return (
    <DesignVariantProvider>
      <AppErrorBoundary>
        <AppShell />
      </AppErrorBoundary>
    </DesignVariantProvider>
  );
}

const TEACHER_ROUTES = new Set(["/checkin", "/me", "/profile", "/late-reason", "/absence"]);
const TEACHER_BOTTOM_BAR_ROUTES = new Set(["/checkin", "/me", "/profile"]);

function AppShell() {
  const { loading, session, profile, school, signOut } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const prevUserIdRef = useRef<string | null>(null);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [theme, setTheme] = useState<"light" | "dark">(() => {
    const saved = localStorage.getItem("classcheck-theme");
    return saved === "dark" ? "dark" : "light";
  });

  useEffect(() => {
    document.documentElement.classList.toggle("dark", theme === "dark");
    localStorage.setItem("classcheck-theme", theme);
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute("content", theme === "dark" ? "#1B389D" : "#2A57EC");
  }, [theme]);

  useEffect(() => {
    setMobileMenuOpen(false);
  }, [location.pathname]);

  // При входе новым пользователем (или смене аккаунта) перенаправляем на стартовый экран его роли
  useEffect(() => {
    if (loading) return;
    const nextId = profile?.id ?? null;
    if (nextId && prevUserIdRef.current !== nextId) {
      const targetHome =
        profile!.role === "developer"
          ? "/presence"
          : profile!.role === "admin"
            ? "/timesheet"
            : "/checkin";
      const onTeacherOnlyRoute = TEACHER_ROUTES.has(location.pathname);
      if (prevUserIdRef.current === null && profile!.role !== "teacher" && onTeacherOnlyRoute) {
        navigate(targetHome, { replace: true });
      } else if (prevUserIdRef.current !== null) {
        navigate(targetHome, { replace: true });
      }
    }
    prevUserIdRef.current = nextId;
  }, [loading, profile, location.pathname, navigate]);

  useGlobalTelemetry(profile?.id);

  const toggleTheme = () => setTheme((t) => (t === "light" ? "dark" : "light"));

  const handleSignOut = async () => {
    navigate("/", { replace: true });
    await signOut();
  };

  if (loading) {
    return (
      <div className="cg-admin-shell flex min-h-[100dvh] items-center justify-center">
        <div className="flex flex-col items-center gap-3 text-white">
          <ClassGateLogo size={52} />
          <span className="h-7 w-7 animate-spin rounded-full border-2 border-white border-t-transparent" />
          <span className="text-sm font-medium text-[#DCE5FF]">Загрузка «Я Здесь»…</span>
        </div>
      </div>
    );
  }

  if (!session) {
    return <LoginPage theme={theme} onToggleTheme={toggleTheme} />;
  }

  if (!profile || !profile.is_active || !school) {
    return (
      <div className="cg-admin-shell center">
        <div className="card narrow items-center text-center">
          <span className="inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-[#FDECEC] text-[#9B2C2C]">
            <ShieldAlert className="h-6 w-6" />
          </span>
          <h2 className="m-0 text-lg font-bold">Доступ ограничен</h2>
          <p className="muted m-0 text-sm">
            Учётная запись не привязана к школе или деактивирована. Обратитесь к администратору.
          </p>
          <button onClick={() => void handleSignOut()} className="secondary w-full">
            <LogOut className="h-4 w-4" />
            Выйти
          </button>
        </div>
      </div>
    );
  }

  const isDev = profile.role === "developer";
  const isReportsAdmin = profile.role === "admin";
  const isAdminShell = isDev || isReportsAdmin;
  const defaultRoute = isDev ? "/presence" : isReportsAdmin ? "/timesheet" : "/checkin";

  // Учителя работают в мобильной оболочке; Завуч (только отчёты) и Разработчик (полный доступ) — в верхней панели
  const useTeacherShell = !isAdminShell;
  const showTeacherBottomBar = useTeacherShell && TEACHER_BOTTOM_BAR_ROUTES.has(location.pathname);
  const isNarrowSubViewInAdmin = isAdminShell && TEACHER_ROUTES.has(location.pathname);

  const adminNav = isDev
    ? [
        { to: "/presence", label: "Сегодня" },
        { to: "/timesheet", label: "Отчёты" },
        { to: "/journal", label: "Журнал" },
        { to: "/staff", label: "Учителя" },
        { to: "/settings", label: "Настройки" },
        { to: "/checkin", label: "Отметиться" },
        { to: "/dev", label: "Консоль" },
      ]
    : [{ to: "/timesheet", label: "Отчёты" }];

  const routesNode = (
    <Suspense
      fallback={
        <div className="flex items-center justify-center gap-2 py-16 text-sm text-[#5A606C] dark:text-slate-300">
          <Loader2 className="h-5 w-5 animate-spin text-[#2D5BEF]" />
          <span>Загрузка…</span>
        </div>
      }
    >
      <Routes>
        {isDev && (
          <>
            <Route path="/presence" element={<PresencePage />} />
            <Route path="/timesheet" element={<TimesheetPage />} />
            <Route path="/journal" element={<JournalPage />} />
            <Route path="/staff" element={<StaffPage />} />
            <Route path="/settings" element={<SettingsPage />} />
            <Route path="/dev" element={<DeveloperPage />} />
            <Route path="/demo" element={<DesignShowcasePage />} />
            <Route path="/checkin" element={<CheckInPage />} />
            <Route path="/me" element={<MyHistoryPage />} />
            <Route path="/late-reason" element={<LateReasonPage />} />
            <Route path="/absence" element={<AbsenceNoticePage />} />
            <Route path="/apps" element={<AppsPage />} />
          </>
        )}
        {isReportsAdmin && <Route path="/timesheet" element={<TimesheetPage />} />}
        {!isAdminShell && (
          <>
            <Route path="/checkin" element={<CheckInPage />} />
            <Route path="/me" element={<MyHistoryPage />} />
            <Route path="/late-reason" element={<LateReasonPage />} />
            <Route path="/absence" element={<AbsenceNoticePage />} />
          </>
        )}
        <Route path="/profile" element={<ProfilePage theme={theme} onToggleTheme={toggleTheme} />} />
        <Route path="*" element={<Navigate to={defaultRoute} replace />} />
      </Routes>
    </Suspense>
  );

  // 1. Mobile-first ClassGate Teacher Shell (01-home, 08-history, profile, late-reason, absence)
  if (useTeacherShell) {
    return (
      <div className="cg-teacher-bg">
        <div className="cg-teacher-frame flex flex-col">
          <main className="flex-1">{routesNode}</main>

          {showTeacherBottomBar && (
            <nav
              aria-label="Меню"
              className="fixed bottom-[calc(env(safe-area-inset-bottom,0px)+14px)] left-1/2 z-40 grid h-[76px] w-[calc(100%-32px)] max-w-[388px] -translate-x-1/2 grid-cols-3 gap-1.5 rounded-[26px] bg-white p-2 shadow-[0_8px_30px_rgba(17,19,24,0.14)] dark:border dark:border-slate-800 dark:bg-[#0e172c]"
            >
              {[
                { to: "/checkin", label: "Главная", icon: <Home className="h-[22px] w-[22px]" /> },
                { to: "/me", label: "История", icon: <CalendarDays className="h-[22px] w-[22px]" /> },
                { to: "/profile", label: "Профиль", icon: <User className="h-[22px] w-[22px]" /> },
              ].map((tab) => {
                const active = location.pathname === tab.to;
                return (
                  <NavLink
                    key={tab.to}
                    to={tab.to}
                    className={cn(
                      "flex flex-col items-center justify-center gap-0.5 rounded-[20px] text-[13px] no-underline transition-colors",
                      active
                        ? "bg-[#F1F2F5] font-semibold text-[#111318] dark:bg-slate-800 dark:text-white"
                        : "font-medium text-[#5A606C] hover:text-[#111318] dark:text-slate-400 dark:hover:text-white",
                    )}
                  >
                    {tab.icon}
                    <span>{tab.label}</span>
                  </NavLink>
                );
              })}
            </nav>
          )}
        </div>
      </div>
    );
  }

  // 2. ClassGate Admin / Administration Shell (01-today, 01-reports, 02-settings, journal, staff, dev)
  return (
    <div className="cg-admin-shell">
      <div className="mx-auto flex max-w-[1280px] flex-col px-4 pb-12 pt-5 sm:px-6 lg:px-8">
        <header className="no-print flex flex-nowrap items-center justify-between gap-2 md:flex-wrap md:gap-4">
          <NavLink to={defaultRoute} className="flex min-w-0 items-center gap-2.5 no-underline">
            <ClassGateLogo size={40} />
            <div className="flex min-w-0 flex-col">
              <span className="truncate text-[19px] font-bold leading-tight text-white sm:text-[20px]">Я Здесь</span>
              <span className="max-w-[155px] truncate text-[12px] text-[#DCE5FF] sm:max-w-[200px]">{school.name}</span>
            </div>
          </NavLink>

          {/* Desktop pill nav */}
          <nav
            aria-label="Разделы"
            className="hidden flex-wrap items-center gap-1 rounded-full bg-white/15 p-1 backdrop-blur-sm md:flex"
          >
            {adminNav.map((item) => {
              const active = location.pathname === item.to;
              return (
                <NavLink
                  key={item.to}
                  to={item.to}
                  className={cn(
                    "flex h-10 items-center rounded-full px-4 text-[15px] no-underline transition-colors",
                    active
                      ? "bg-white font-semibold text-[#111318] shadow-sm"
                      : "font-medium text-white hover:bg-white/15",
                  )}
                >
                  {item.label}
                </NavLink>
              );
            })}
          </nav>

          {/* Right actions */}
          <div className="ml-auto flex items-center gap-2">
            <button
              type="button"
              onClick={toggleTheme}
              aria-label={theme === "light" ? "Тёмная тема" : "Светлая тема"}
              title={theme === "light" ? "Тёмная тема" : "Светлая тема"}
              className="sm flex h-10 w-10 items-center justify-center rounded-full border-white/25 bg-white/15 p-0 text-white hover:bg-white/25"
            >
              {theme === "light" ? <Moon className="h-4 w-4" /> : <Sun className="h-4 w-4" />}
            </button>

            <NavLink
              to="/profile"
              title={`${profile.full_name} — профиль`}
              className="flex h-11 w-11 items-center justify-center rounded-full border-2 border-white/60 bg-white/20 text-[15px] font-semibold text-white no-underline transition hover:bg-white/30"
            >
              {initialsOf(profile.full_name)}
            </NavLink>

            <button
              type="button"
              onClick={() => void handleSignOut()}
              title="Выйти"
              aria-label="Выйти из аккаунта"
              className="sm hidden h-10 w-10 items-center justify-center rounded-full border-white/25 bg-white/15 p-0 text-white hover:bg-white/25 sm:inline-flex"
            >
              <LogOut className="h-4 w-4" />
            </button>

            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Открыть меню"
              className="sm flex h-10 w-10 items-center justify-center rounded-full border-white/25 bg-white/15 p-0 text-white hover:bg-white/25 md:hidden"
            >
              <Menu className="h-5 w-5" />
            </button>
          </div>
        </header>

        {/* Mobile drawer for admin */}
        <AnimatePresence>
          {mobileMenuOpen && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setMobileMenuOpen(false)}
              className="fixed inset-0 z-50 flex justify-end bg-black/50 backdrop-blur-sm md:hidden"
            >
              <motion.aside
                initial={{ x: "100%" }}
                animate={{ x: 0 }}
                exit={{ x: "100%" }}
                transition={{ type: "spring", stiffness: 360, damping: 34 }}
                onClick={(e) => e.stopPropagation()}
                className="flex h-full w-72 max-w-[85vw] flex-col bg-white px-5 pb-[calc(env(safe-area-inset-bottom,0px)+20px)] pt-[calc(env(safe-area-inset-top,0px)+20px)] shadow-2xl dark:bg-[#0e172c]"
              >
                <div className="mb-4 flex items-center justify-between">
                  <span className="text-[16px] font-bold text-[#111318] dark:text-white">Разделы</span>
                  <button
                    type="button"
                    onClick={() => setMobileMenuOpen(false)}
                    className="sm h-9 w-9 rounded-full p-0"
                    aria-label="Закрыть меню"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
                <nav className="flex flex-1 flex-col gap-1">
                  {adminNav.map((item) => {
                    const active = location.pathname === item.to;
                    return (
                      <NavLink
                        key={item.to}
                        to={item.to}
                        onClick={() => setMobileMenuOpen(false)}
                        className={cn(
                          "flex h-12 items-center rounded-[14px] px-4 text-[16px] no-underline",
                          active
                            ? "bg-[#EEF2FE] font-semibold text-[#2D5BEF] dark:bg-blue-950/60 dark:text-blue-300"
                            : "font-medium text-[#111318] hover:bg-[#F5F7FB] dark:text-slate-200 dark:hover:bg-slate-800",
                        )}
                      >
                        {item.label}
                      </NavLink>
                    );
                  })}
                </nav>
                <button type="button" onClick={() => void handleSignOut()} className="secondary mt-4 w-full text-[#9B2C2C]">
                  <LogOut className="h-4 w-4" />
                  Выйти
                </button>
              </motion.aside>
            </motion.div>
          )}
        </AnimatePresence>

        <main className={cn("mt-7", isNarrowSubViewInAdmin && "mx-auto w-full max-w-[460px]")}>
          {routesNode}
        </main>
      </div>
    </div>
  );
}
