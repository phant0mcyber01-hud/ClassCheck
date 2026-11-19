import { useEffect, useState, type ReactNode } from "react";
import { NavLink, Navigate, Route, Routes, useLocation } from "react-router-dom";
import { motion } from "framer-motion";
import {
  Activity,
  CalendarRange,
  ClipboardList,
  LogOut,
  Moon,
  Settings,
  ShieldAlert,
  ShieldCheck,
  Sun,
  UserCheck,
  Users,
} from "lucide-react";
import { useAuth } from "./auth";
import { Avatar, cn } from "./components/ui";
import LoginPage from "./pages/LoginPage";
import PresencePage from "./pages/PresencePage";
import TimesheetPage from "./pages/TimesheetPage";
import JournalPage from "./pages/JournalPage";
import StaffPage from "./pages/StaffPage";
import SettingsPage from "./pages/SettingsPage";
import MyHistoryPage from "./pages/MyHistoryPage";

interface NavItem {
  to: string;
  label: string;
  icon: ReactNode;
}

export default function App() {
  const { loading, session, profile, school, signOut } = useAuth();
  const location = useLocation();
  const [theme, setTheme] = useState<"light" | "dark">(() => {
    const saved = localStorage.getItem("classcheck-theme");
    return saved === "dark" ? "dark" : "light";
  });

  useEffect(() => {
    document.documentElement.classList.toggle("dark", theme === "dark");
    localStorage.setItem("classcheck-theme", theme);
  }, [theme]);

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
          { to: "/presence", label: "Монитор присутствия", icon: <Activity className="h-4 w-4" /> },
          { to: "/timesheet", label: "Электронный табель", icon: <CalendarRange className="h-4 w-4" /> },
          { to: "/journal", label: "Журнал отметок", icon: <ClipboardList className="h-4 w-4" /> },
          { to: "/staff", label: "Сотрудники", icon: <Users className="h-4 w-4" /> },
          { to: "/settings", label: "Настройки школы", icon: <Settings className="h-4 w-4" /> },
        ]
      : []),
    { to: "/me", label: "Моя посещаемость", icon: <UserCheck className="h-4 w-4" /> },
  ];

  return (
    <div className="layout">
      <aside className="sidebar">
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

        <div className="mt-4 border-t border-slate-200/80 pt-3 dark:border-slate-800">
          <div className="flex items-center gap-2.5 rounded-xl bg-slate-50/90 p-2.5 dark:bg-slate-800/50">
            <Avatar name={profile.full_name} role={profile.role} size="md" />
            <div className="min-w-0 flex-1">
              <div className="truncate text-xs font-semibold text-slate-900 dark:text-white">
                {profile.full_name}
              </div>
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
      </aside>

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
          <Route path="/me" element={<MyHistoryPage />} />
          <Route path="*" element={<Navigate to={isAdmin ? "/presence" : "/me"} replace />} />
        </Routes>
      </main>
    </div>
  );
}
