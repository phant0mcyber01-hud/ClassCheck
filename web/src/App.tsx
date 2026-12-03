import { Component, Suspense, lazy, useEffect, useState, type ErrorInfo, type ReactNode } from "react";
import { NavLink, Navigate, Route, Routes, useLocation } from "react-router-dom";
import { AnimatePresence, motion } from "framer-motion";
import {
  Activity,
  CalendarRange,
  ClipboardList,
  Fingerprint,
  Loader2,
  LogOut,
  Menu,
  Moon,
  RefreshCw,
  Settings,
  ShieldAlert,
  ShieldCheck,
  Smartphone,
  Sun,
  Terminal,
  UserCheck,
  Users,
  X,
} from "lucide-react";
import { useAuth } from "./auth";
import {
  Avatar,
  DesignVariantProvider,
  cn,
  useDesignVariant,
  useScreenSize,
} from "./components/ui";
import { logTelemetry, useGlobalTelemetry } from "./telemetry";
import LoginPage from "./pages/LoginPage";

const PresencePage = lazy(() => import("./pages/PresencePage"));
const TimesheetPage = lazy(() => import("./pages/TimesheetPage"));
const JournalPage = lazy(() => import("./pages/JournalPage"));
const StaffPage = lazy(() => import("./pages/StaffPage"));
const SettingsPage = lazy(() => import("./pages/SettingsPage"));
const MyHistoryPage = lazy(() => import("./pages/MyHistoryPage"));
const CheckInPage = lazy(() => import("./pages/CheckInPage"));
const DesignShowcasePage = lazy(() => import("./pages/DesignShowcasePage"));
const DeveloperPage = lazy(() => import("./pages/DeveloperPage"));
const AppsPage = lazy(() => import("./pages/AppsPage"));

interface NavItem {
  to: string;
  label: string;
  shortLabel: string;
  icon: ReactNode;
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
            <span className="inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-rose-100 text-rose-600 dark:bg-rose-950/60 dark:text-rose-300">
              <ShieldAlert className="h-6 w-6" />
            </span>
            <h2 className="m-0 text-lg font-bold">Произошёл сбой отображения</h2>
            <p className="muted m-0 text-sm">
              Ошибка зафиксирована для разработчика. Перезагрузите экран, чтобы продолжить работу.
            </p>
            {this.state.errorMessage && (
              <div className="w-full rounded-lg bg-slate-100 px-3 py-2 text-xs text-slate-600 dark:bg-slate-800 dark:text-slate-300">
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

function AppShell() {
  const { loading, session, profile, school, signOut } = useAuth();
  const location = useLocation();
  const { variant } = useDesignVariant();
  const { isPhone, isMobileNav, isTouchDevice } = useScreenSize();
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [theme, setTheme] = useState<"light" | "dark">(() => {
    const saved = localStorage.getItem("classcheck-theme");
    return saved === "dark" ? "dark" : "light";
  });

  useEffect(() => {
    document.documentElement.classList.toggle("dark", theme === "dark");
    localStorage.setItem("classcheck-theme", theme);
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute("content", theme === "dark" ? "#020617" : "#0f2547");
  }, [theme]);

  useEffect(() => {
    setDrawerOpen(false);
  }, [location.pathname]);

  useGlobalTelemetry(profile?.id);

  if (loading) {
    return (
      <div className="center bg-grid-pattern">
        <div className="flex flex-col items-center gap-3 text-slate-500 dark:text-slate-400">
          <span className="h-9 w-9 animate-spin rounded-full border-2 border-blue-600 border-t-transparent" />
          <span className="text-sm font-medium">Загрузка системы…</span>
        </div>
      </div>
    );
  }

  if (!session) {
    return <LoginPage theme={theme} onToggleTheme={() => setTheme((t) => (t === "light" ? "dark" : "light"))} />;
  }

  if (!profile || !profile.is_active || !school) {
    return (
      <div className="center bg-grid-pattern">
        <div className="card narrow items-center text-center">
          <span className="inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-rose-100 text-rose-600 dark:bg-rose-950/60 dark:text-rose-300">
            <ShieldAlert className="h-6 w-6" />
          </span>
          <h2 className="m-0 text-lg font-bold">Доступ ограничен</h2>
          <p className="muted m-0 text-sm">
            Учётная запись не привязана к школе или деактивирована. Обратитесь к администратору.
          </p>
          <button onClick={signOut} className="w-full">
            <LogOut className="h-4 w-4" />
            Выйти
          </button>
        </div>
      </div>
    );
  }

  const isDev = profile.role === "developer";
  const isAdmin = profile.role === "admin" || isDev;
  const isAcademic = variant === "academic";
  const isMinimalTopNav = variant === "minimal" && !isMobileNav;

  const navItems: NavItem[] = [
    ...(isAdmin
      ? [
          { to: "/presence", label: "Монитор присутствия", shortLabel: "Монитор", icon: <Activity className="h-4 w-4" /> },
          { to: "/timesheet", label: "Электронный табель", shortLabel: "Табель", icon: <CalendarRange className="h-4 w-4" /> },
          { to: "/journal", label: "Журнал отметок", shortLabel: "Журнал", icon: <ClipboardList className="h-4 w-4" /> },
          { to: "/staff", label: "Сотрудники", shortLabel: "Штат", icon: <Users className="h-4 w-4" /> },
          { to: "/settings", label: "Настройки школы", shortLabel: "Школа", icon: <Settings className="h-4 w-4" /> },
        ]
      : []),
    { to: "/checkin", label: "Отметиться (GPS)", shortLabel: "Отметка", icon: <Fingerprint className="h-4 w-4" /> },
    { to: "/me", label: "Моя посещаемость", shortLabel: "История", icon: <UserCheck className="h-4 w-4" /> },
    { to: "/apps", label: "Приложения (Android / iPhone / ПК)", shortLabel: "Прилож.", icon: <Smartphone className="h-4 w-4" /> },
    ...(isDev
      ? [{ to: "/dev", label: "Консоль разработчика", shortLabel: "Разраб", icon: <Terminal className="h-4 w-4" /> }]
      : []),
  ];

  const defaultRoute = isAdmin
    ? "/presence"
    : isPhone || isTouchDevice
      ? "/checkin"
      : "/me";

  const checkinNav = navItems.find((n) => n.to === "/checkin")!;
  const bottomTabs = isAdmin
    ? [navItems[0], navItems[1], navItems[2], checkinNav]
    : navItems;

  const emblemBadge = isAcademic
    ? "rounded-md bg-gradient-to-br from-blue-600 to-blue-400 text-white ring-1 ring-blue-300/40"
    : variant === "minimal"
      ? "rounded-xl bg-gradient-to-br from-indigo-500 to-violet-600 text-white"
      : "rounded-xl bg-gradient-to-br from-blue-600 to-sky-600 text-white";

  const sidebarSchoolCard = (
    <div
      className={cn(
        "mb-4 p-3",
        isAcademic
          ? "rounded-md border border-blue-800/80 bg-blue-950/70"
          : "rounded-xl border border-slate-200/80 bg-gradient-to-br from-blue-50/90 via-white to-sky-50/60 dark:border-slate-800 dark:from-blue-950/40 dark:via-slate-900 dark:to-slate-900",
      )}
    >
      <div className="flex items-center gap-2.5">
        <span className={cn("inline-flex h-9 w-9 shrink-0 items-center justify-center shadow-sm", emblemBadge)}>
          <ShieldCheck className="h-5 w-5" />
        </span>
        <div className="min-w-0">
          <div className={cn("truncate text-sm font-bold tracking-tight", isAcademic ? "text-white" : "text-slate-900 dark:text-white")}>
            Школьный Табель
          </div>
          <div
            className={cn("truncate text-xs", isAcademic ? "text-blue-200" : "text-slate-500 dark:text-slate-400")}
            title={school.name}
          >
            {school.name}
          </div>
        </div>
      </div>
      <div className={cn("mt-2.5 flex items-center justify-between text-[11px]", isAcademic ? "text-blue-200" : "text-slate-500 dark:text-slate-400")}>
        <span
          className={cn(
            "rounded-full px-2 py-0.5 font-medium",
            isAcademic ? "bg-blue-900/90 text-blue-200 ring-1 ring-blue-700/60" : "bg-white/80 ring-1 ring-slate-200/80 dark:bg-slate-800/80 dark:ring-slate-700",
          )}
        >
          {school.timezone}
        </span>
        <span>с {school.work_start_time.slice(0, 5)}</span>
      </div>
    </div>
  );

  const sidebarFooter = (
    <div className={cn("mt-4 border-t pt-3", isAcademic ? "border-blue-900/80" : "border-slate-200/80 dark:border-slate-800")}>
      <div className={cn("flex items-center gap-2.5 rounded-xl p-2.5", isAcademic ? "bg-blue-950/70" : "bg-slate-50/90 dark:bg-slate-800/50")}>
        <Avatar name={profile.full_name} role={profile.role} size="md" />
        <div className="min-w-0 flex-1">
          <div className={cn("truncate text-xs font-semibold", isAcademic ? "text-white" : "text-slate-900 dark:text-white")}>
            {profile.full_name}
          </div>
          <div className={cn("truncate text-[11px]", isAcademic ? "text-blue-200" : "text-slate-500 dark:text-slate-400")}>
            {isDev ? "Разработчик" : isAdmin ? "Завуч / администратор" : "Учитель"}
          </div>
        </div>
        <button
          type="button"
          onClick={() => setTheme((t) => (t === "light" ? "dark" : "light"))}
          title={theme === "light" ? "Тёмная тема" : "Светлая тема"}
          className={cn(
            "sm h-8 w-8 shrink-0 p-0",
            isAcademic && "border-blue-800 bg-blue-900/70 text-blue-100 hover:bg-blue-800 hover:text-white",
          )}
        >
          {theme === "light" ? <Moon className="h-3.5 w-3.5" /> : <Sun className="h-3.5 w-3.5" />}
        </button>
      </div>
      <button
        type="button"
        onClick={signOut}
        className={cn(
          "mt-2 w-full justify-start border-transparent bg-transparent text-xs",
          isAcademic
            ? "text-blue-200 hover:bg-blue-900/60 hover:text-white"
            : "text-slate-500 hover:bg-rose-50 hover:text-rose-600 dark:text-slate-400 dark:hover:bg-rose-950/40 dark:hover:text-rose-300",
        )}
      >
        <LogOut className="h-3.5 w-3.5" />
        Выйти из аккаунта
      </button>
    </div>
  );

  return (
    <div className={cn("layout", !isMobileNav && !isMinimalTopNav && "lg:flex-row")}>
      {/* Sticky Mobile / Narrow Top Bar */}
      {isMobileNav && (
        <header
          className={cn(
            "sticky top-0 z-40 flex items-center justify-between gap-3 border-b px-4 py-2.5 backdrop-blur-md",
            isAcademic
              ? "border-blue-900 bg-[#0f2547] text-white dark:bg-[#09162e]"
              : "border-slate-200/80 bg-white/90 dark:border-slate-800 dark:bg-slate-900/90",
          )}
        >
          <div className="flex min-w-0 items-center gap-2.5">
            <span className={cn("inline-flex h-8 w-8 shrink-0 items-center justify-center shadow-sm", emblemBadge)}>
              <ShieldCheck className="h-4 w-4" />
            </span>
            <div className="min-w-0">
              <div className={cn("truncate text-sm font-bold leading-tight", isAcademic ? "text-white" : "text-slate-900 dark:text-white")}>
                Школьный Табель
              </div>
              <div className={cn("truncate text-[11px]", isAcademic ? "text-blue-200" : "text-slate-500 dark:text-slate-400")}>
                {school.name}
              </div>
            </div>
          </div>
          <div className="flex shrink-0 items-center gap-1.5">
            <button
              type="button"
              onClick={() => setTheme((t) => (t === "light" ? "dark" : "light"))}
              title={theme === "light" ? "Тёмная тема" : "Светлая тема"}
              className={cn(
                "sm h-9 w-9 p-0",
                isAcademic && "border-blue-800 bg-blue-900/70 text-blue-100 hover:bg-blue-800 hover:text-white",
              )}
            >
              {theme === "light" ? <Moon className="h-4 w-4" /> : <Sun className="h-4 w-4" />}
            </button>
            <button
              type="button"
              onClick={() => setDrawerOpen(true)}
              aria-label="Открыть меню"
              className={cn(
                "sm h-9 w-9 p-0",
                isAcademic && "border-blue-800 bg-blue-900/70 text-blue-100 hover:bg-blue-800 hover:text-white",
              )}
            >
              <Menu className="h-4 w-4" />
            </button>
          </div>
        </header>
      )}

      {/* Вариант 3 (Minimal Indigo): Верхняя горизонтальная панель-капсула на десктопе */}
      {isMinimalTopNav && (
        <header className="sticky top-0 z-40 px-8 pt-4">
          <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 rounded-full border border-slate-200/70 bg-white/90 px-4 py-2 shadow-lg shadow-indigo-500/5 backdrop-blur-md dark:border-slate-800 dark:bg-slate-900/90">
            <div className="flex items-center gap-2.5 pl-1">
              <span className={cn("inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full shadow-sm", emblemBadge)}>
                <ShieldCheck className="h-4 w-4" />
              </span>
              <div className="min-w-0">
                <div className="truncate text-sm font-bold leading-tight text-slate-900 dark:text-white">
                  Школьный Табель
                </div>
                <div className="max-w-[160px] truncate text-[11px] text-slate-500 dark:text-slate-400">
                  {school.name}
                </div>
              </div>
            </div>

            <nav className="flex flex-wrap items-center gap-1">
              {navItems.map((item) => {
                const active = location.pathname === item.to;
                return (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    className={cn(
                      "inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold no-underline transition-all",
                      active
                        ? "bg-indigo-600 text-white shadow-sm"
                        : "text-slate-600 hover:bg-indigo-50 hover:text-indigo-700 dark:text-slate-300 dark:hover:bg-slate-800",
                    )}
                  >
                    {item.icon}
                    <span>{item.shortLabel}</span>
                  </NavLink>
                );
              })}
            </nav>

            <div className="flex items-center gap-2">
              <Avatar name={profile.full_name} role={profile.role} size="sm" />
              <button
                type="button"
                onClick={() => setTheme((t) => (t === "light" ? "dark" : "light"))}
                title={theme === "light" ? "Тёмная тема" : "Светлая тема"}
                className="sm h-8 w-8 rounded-full p-0"
              >
                {theme === "light" ? <Moon className="h-3.5 w-3.5" /> : <Sun className="h-3.5 w-3.5" />}
              </button>
              <button
                type="button"
                onClick={signOut}
                title="Выйти"
                className="sm h-8 w-8 rounded-full p-0 text-slate-500 hover:text-rose-600"
              >
                <LogOut className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        </header>
      )}

      {/* Левый сайдбар на десктопе (Academic Navy) */}
      {!isMobileNav && !isMinimalTopNav && (
        <aside className="sidebar flex">
          {sidebarSchoolCard}
          <nav className="flex flex-1 flex-col gap-1">
            {navItems.map((item) => {
              const active = location.pathname === item.to;
              return (
                <NavLink
                  key={item.to}
                  to={item.to}
                  className={cn(
                    "relative flex items-center gap-2.5 px-3 py-2.5 text-[13.5px] font-medium no-underline transition-colors",
                    isAcademic ? "rounded-md" : "rounded-lg",
                    isAcademic
                      ? active
                        ? "text-white font-semibold"
                        : "text-blue-100/90 hover:bg-blue-900/60 hover:text-white"
                      : active
                        ? "text-blue-700 dark:text-blue-300"
                        : "text-slate-600 hover:bg-slate-100/80 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800/70 dark:hover:text-white",
                  )}
                >
                  {active && (
                    <motion.span
                      layoutId="nav-pill"
                      transition={{ type: "spring", stiffness: 380, damping: 30 }}
                      className={cn(
                        "absolute inset-0",
                        isAcademic
                          ? "rounded-md bg-blue-600 shadow-sm ring-1 ring-blue-400/40"
                          : "rounded-lg bg-blue-500/12 ring-1 ring-blue-500/25 dark:bg-blue-500/15",
                      )}
                    />
                  )}
                  <span className="relative z-10 flex items-center gap-2.5">
                    {item.icon}
                    <span>{item.label}</span>
                  </span>
                </NavLink>
              );
            })}
          </nav>
          {sidebarFooter}
        </aside>
      )}

      {/* Mobile Slide-Over Drawer */}
      <AnimatePresence>
        {isMobileNav && drawerOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setDrawerOpen(false)}
            className="fixed inset-0 z-50 flex bg-slate-950/50 backdrop-blur-sm"
          >
            <motion.aside
              initial={{ x: "-100%" }}
              animate={{ x: 0 }}
              exit={{ x: "-100%" }}
              transition={{ type: "spring", stiffness: 360, damping: 34 }}
              onClick={(e) => e.stopPropagation()}
              className={cn(
                "flex h-full w-72 max-w-[85vw] flex-col border-r p-4 shadow-2xl",
                isAcademic
                  ? "border-blue-900 bg-[#0f2547] text-white dark:bg-[#09162e]"
                  : "border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900",
              )}
            >
              <div className="mb-3 flex items-center justify-between">
                <span className={cn("text-xs font-semibold uppercase tracking-wider", isAcademic ? "text-blue-200" : "text-slate-400")}>
                  Меню
                </span>
                <button
                  type="button"
                  className={cn(
                    "sm h-8 w-8 p-0",
                    isAcademic && "border-blue-800 bg-blue-900/70 text-blue-100 hover:bg-blue-800 hover:text-white",
                  )}
                  onClick={() => setDrawerOpen(false)}
                  aria-label="Закрыть меню"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              {sidebarSchoolCard}
              <nav className="flex flex-1 flex-col gap-1 overflow-y-auto">
                {navItems.map((item) => {
                  const active = location.pathname === item.to;
                  return (
                    <NavLink
                      key={item.to}
                      to={item.to}
                      onClick={() => setDrawerOpen(false)}
                      className={cn(
                        "flex items-center gap-2.5 rounded-lg px-3 py-2.5 text-sm font-medium no-underline transition-colors",
                        isAcademic
                          ? active
                            ? "bg-blue-600 text-white font-semibold shadow-sm ring-1 ring-blue-400/40"
                            : "text-blue-100 hover:bg-blue-900/60"
                          : active
                            ? "bg-blue-500/15 text-blue-700 ring-1 ring-blue-500/20 dark:text-blue-300"
                            : "text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800",
                      )}
                    >
                      {item.icon}
                      <span>{item.label}</span>
                    </NavLink>
                  );
                })}
              </nav>
              {sidebarFooter}
            </motion.aside>
          </motion.div>
        )}
      </AnimatePresence>

      <main className={cn("content", isMinimalTopNav && "mx-auto w-full max-w-7xl")}>
        <Suspense
          fallback={
            <div className="card flex items-center justify-center gap-2 py-12 text-sm text-slate-500 dark:text-slate-400">
              <Loader2 className="h-4 w-4 animate-spin text-blue-600" />
              <span>Загрузка раздела…</span>
            </div>
          }
        >
          <Routes>
            {isAdmin && (
              <>
                <Route path="/presence" element={<PresencePage />} />
                <Route path="/timesheet" element={<TimesheetPage />} />
                <Route path="/journal" element={<JournalPage />} />
                <Route path="/staff" element={<StaffPage />} />
                <Route path="/settings" element={<SettingsPage />} />
              </>
            )}
            {isDev && (
              <>
                <Route path="/dev" element={<DeveloperPage />} />
                <Route path="/demo" element={<DesignShowcasePage />} />
              </>
            )}
            <Route path="/checkin" element={<CheckInPage />} />
            <Route path="/me" element={<MyHistoryPage />} />
            <Route path="/apps" element={<AppsPage />} />
            <Route path="*" element={<Navigate to={defaultRoute} replace />} />
          </Routes>
        </Suspense>
      </main>

      {/* Fixed Mobile Bottom Navigation Bar */}
      {isMobileNav && (
        <nav className="fixed inset-x-0 bottom-0 z-40 flex items-stretch justify-around border-t border-slate-200/90 bg-white/95 px-1 py-1.5 backdrop-blur-md dark:border-slate-800 dark:bg-slate-900/95">
          {bottomTabs.map((item) => {
            const active = location.pathname === item.to;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                className={cn(
                  "flex min-w-0 flex-1 flex-col items-center justify-center gap-0.5 rounded-lg py-1 text-[10.5px] font-medium no-underline transition-colors",
                  active
                    ? isAcademic
                      ? "font-semibold text-blue-700 dark:text-blue-400"
                      : variant === "minimal"
                        ? "text-indigo-600 dark:text-indigo-400"
                        : "text-blue-600 dark:text-blue-400"
                    : "text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white",
                )}
              >
                <span
                  className={cn(
                    "flex h-7 w-10 items-center justify-center rounded-full transition-colors",
                    active && (isAcademic ? "bg-blue-600/15" : variant === "minimal" ? "bg-indigo-500/15" : "bg-blue-500/15"),
                  )}
                >
                  {item.icon}
                </span>
                <span className="truncate">{item.shortLabel}</span>
              </NavLink>
            );
          })}
          {isAdmin && (
            <button
              type="button"
              onClick={() => setDrawerOpen(true)}
              className="flex min-w-0 flex-1 flex-col items-center justify-center gap-0.5 rounded-lg border-0 bg-transparent py-1 text-[10.5px] font-medium text-slate-500 hover:bg-transparent hover:text-slate-900 dark:text-slate-400 dark:hover:text-white"
            >
              <span className="flex h-7 w-10 items-center justify-center rounded-full">
                <Menu className="h-4 w-4" />
              </span>
              <span className="truncate">Ещё</span>
            </button>
          )}
        </nav>
      )}
    </div>
  );
}
