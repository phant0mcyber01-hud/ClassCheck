import { useEffect, useState, type ReactNode } from "react";
import { NavLink, Navigate, Route, Routes, useLocation } from "react-router-dom";
import { AnimatePresence, motion } from "framer-motion";
import {
  Activity,
  CalendarRange,
  ClipboardList,
  Fingerprint,
  LogOut,
  Menu,
  Moon,
  Settings,
  ShieldAlert,
  ShieldCheck,
  Sun,
  UserCheck,
  Users,
  X,
} from "lucide-react";
import { useAuth } from "./auth";
import { Avatar, cn, useScreenSize } from "./components/ui";
import LoginPage from "./pages/LoginPage";
import PresencePage from "./pages/PresencePage";
import TimesheetPage from "./pages/TimesheetPage";
import JournalPage from "./pages/JournalPage";
import StaffPage from "./pages/StaffPage";
import SettingsPage from "./pages/SettingsPage";
import MyHistoryPage from "./pages/MyHistoryPage";
import CheckInPage from "./pages/CheckInPage";

interface NavItem {
  to: string;
  label: string;
  shortLabel: string;
  icon: ReactNode;
}

export default function App() {
  const { loading, session, profile, school, signOut } = useAuth();
  const location = useLocation();
  const { isPhone, isMobileNav, isTouchDevice } = useScreenSize();
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [theme, setTheme] = useState<"light" | "dark">(() => {
    const saved = localStorage.getItem("classcheck-theme");
    return saved === "dark" ? "dark" : "light";
  });

  useEffect(() => {
    document.documentElement.classList.toggle("dark", theme === "dark");
    localStorage.setItem("classcheck-theme", theme);
  }, [theme]);

  useEffect(() => {
    setDrawerOpen(false);
  }, [location.pathname]);

  if (loading) {
    return (
      <div className="center bg-grid-pattern">
        <div className="flex flex-col items-center gap-3 text-slate-500 dark:text-slate-400">
          <span className="h-9 w-9 animate-spin rounded-full border-2 border-emerald-500 border-t-transparent" />
          <span className="text-sm font-medium">Загрузка системы…</span>
        </div>
      </div>
    );
  }

  if (!session) return <LoginPage />;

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

  const isAdmin = profile.role === "admin";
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
  ];

  const defaultRoute = isAdmin
    ? "/presence"
    : isPhone || isTouchDevice
      ? "/checkin"
      : "/me";

  const bottomTabs = isAdmin
    ? [
        navItems[0], // Монитор
        navItems[1], // Табель
        navItems[2], // Журнал
        navItems[5], // Отметка
      ]
    : navItems;

  const sidebarSchoolCard = (
    <div className="mb-4 rounded-xl border border-slate-200/80 bg-gradient-to-br from-emerald-50/90 via-white to-teal-50/60 p-3 dark:border-slate-800 dark:from-emerald-950/40 dark:via-slate-900 dark:to-slate-900">
      <div className="flex items-center gap-2.5">
        <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-emerald-500 to-teal-600 text-white shadow-sm">
          <ShieldCheck className="h-5 w-5" />
        </span>
        <div className="min-w-0">
          <div className="truncate text-sm font-bold tracking-tight text-slate-900 dark:text-white">
            Школьный Табель
          </div>
          <div className="truncate text-xs text-slate-500 dark:text-slate-400" title={school.name}>
            {school.name}
          </div>
        </div>
      </div>
      <div className="mt-2.5 flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400">
        <span className="rounded-full bg-white/80 px-2 py-0.5 font-medium ring-1 ring-slate-200/80 dark:bg-slate-800/80 dark:ring-slate-700">
          {school.timezone}
        </span>
        <span>с {school.work_start_time.slice(0, 5)}</span>
      </div>
    </div>
  );

  const sidebarFooter = (
    <div className="mt-4 border-t border-slate-200/80 pt-3 dark:border-slate-800">
      <div className="flex items-center gap-2.5 rounded-xl bg-slate-50/90 p-2.5 dark:bg-slate-800/50">
        <Avatar name={profile.full_name} role={profile.role} size="md" />
        <div className="min-w-0 flex-1">
          <div className="truncate text-xs font-semibold text-slate-900 dark:text-white">{profile.full_name}</div>
          <div className="truncate text-[11px] text-slate-500 dark:text-slate-400">
            {isAdmin ? "Завуч / администратор" : "Учитель"}
          </div>
        </div>
        <button
          type="button"
          onClick={() => setTheme((t) => (t === "light" ? "dark" : "light"))}
          title={theme === "light" ? "Тёмная тема" : "Светлая тема"}
          className="sm h-8 w-8 shrink-0 p-0"
        >
          {theme === "light" ? <Moon className="h-3.5 w-3.5" /> : <Sun className="h-3.5 w-3.5" />}
        </button>
      </div>
      <button
        type="button"
        onClick={signOut}
        className="mt-2 w-full justify-start border-transparent bg-transparent text-xs text-slate-500 hover:bg-rose-50 hover:text-rose-600 dark:text-slate-400 dark:hover:bg-rose-950/40 dark:hover:text-rose-300"
      >
        <LogOut className="h-3.5 w-3.5" />
        Выйти из аккаунта
      </button>
    </div>
  );

  return (
    <div className={cn("layout", !isMobileNav && "lg:flex-row")}>
      {/* Sticky Mobile / Narrow Top Bar */}
      {isMobileNav && (
        <header className="sticky top-0 z-40 flex items-center justify-between gap-3 border-b border-slate-200/80 bg-white/90 px-4 py-2.5 backdrop-blur-md dark:border-slate-800 dark:bg-slate-900/90">
          <div className="flex min-w-0 items-center gap-2.5">
            <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-emerald-500 to-teal-600 text-white shadow-sm">
              <ShieldCheck className="h-4 w-4" />
            </span>
            <div className="min-w-0">
              <div className="truncate text-sm font-bold leading-tight text-slate-900 dark:text-white">
                Школьный Табель
              </div>
              <div className="truncate text-[11px] text-slate-500 dark:text-slate-400">{school.name}</div>
            </div>
          </div>
          <div className="flex shrink-0 items-center gap-1.5">
            <button
              type="button"
              onClick={() => setTheme((t) => (t === "light" ? "dark" : "light"))}
              title={theme === "light" ? "Тёмная тема" : "Светлая тема"}
              className="sm h-9 w-9 p-0"
            >
              {theme === "light" ? <Moon className="h-4 w-4" /> : <Sun className="h-4 w-4" />}
            </button>
            <button
              type="button"
              onClick={() => setDrawerOpen(true)}
              aria-label="Открыть меню"
              className="sm h-9 w-9 p-0"
            >
              <Menu className="h-4 w-4" />
            </button>
          </div>
        </header>
      )}

      {/* Desktop Sidebar */}
      {!isMobileNav && (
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
                    "relative flex items-center gap-2.5 rounded-lg px-3 py-2.5 text-[13.5px] font-medium no-underline transition-colors",
                    active
                      ? "text-emerald-700 dark:text-emerald-300"
                      : "text-slate-600 hover:bg-slate-100/80 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800/70 dark:hover:text-white",
                  )}
                >
                  {active && (
                    <motion.span
                      layoutId="nav-pill"
                      transition={{ type: "spring", stiffness: 380, damping: 30 }}
                      className="absolute inset-0 rounded-lg bg-emerald-500/12 ring-1 ring-emerald-500/20 dark:bg-emerald-500/15"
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
              className="flex h-full w-72 max-w-[85vw] flex-col border-r border-slate-200 bg-white p-4 shadow-2xl dark:border-slate-800 dark:bg-slate-900"
            >
              <div className="mb-3 flex items-center justify-between">
                <span className="text-xs font-semibold uppercase tracking-wider text-slate-400">Меню</span>
                <button
                  type="button"
                  className="sm h-8 w-8 p-0"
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
                        active
                          ? "bg-emerald-500/15 text-emerald-700 ring-1 ring-emerald-500/20 dark:text-emerald-300"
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

      <main className="content">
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
          <Route path="/checkin" element={<CheckInPage />} />
          <Route path="/me" element={<MyHistoryPage />} />
          <Route path="*" element={<Navigate to={defaultRoute} replace />} />
        </Routes>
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
                    ? "text-emerald-600 dark:text-emerald-400"
                    : "text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white",
                )}
              >
                <span
                  className={cn(
                    "flex h-7 w-10 items-center justify-center rounded-full transition-colors",
                    active && "bg-emerald-500/15",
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
