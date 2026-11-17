import { NavLink, Navigate, Route, Routes } from "react-router-dom";
import { useAuth } from "./auth";
import LoginPage from "./pages/LoginPage";
import PresencePage from "./pages/PresencePage";
import TimesheetPage from "./pages/TimesheetPage";
import JournalPage from "./pages/JournalPage";
import StaffPage from "./pages/StaffPage";
import SettingsPage from "./pages/SettingsPage";
import MyHistoryPage from "./pages/MyHistoryPage";

export default function App() {
  const { loading, session, profile, school, signOut } = useAuth();

  if (loading) return <div className="center muted">Загрузка…</div>;
  if (!session) return <LoginPage />;

  if (!profile || !profile.is_active || !school) {
    return (
      <div className="center">
        <div className="card narrow">
          <h2>Доступ ограничен</h2>
          <p className="muted">
            Учётная запись не привязана к школе или деактивирована. Обратитесь к администратору.
          </p>
          <button onClick={signOut}>Выйти</button>
        </div>
      </div>
    );
  }

  const isAdmin = profile.role === "admin";

  return (
    <div className="layout">
      <aside className="sidebar">
        <div className="brand">
          <span className="logo">✓</span>
          <div>
            <div className="brand-title">Школьный Табель</div>
            <div className="brand-sub">{school.name}</div>
          </div>
        </div>
        <nav>
          {isAdmin && (
            <>
              <NavLink to="/presence">Монитор присутствия</NavLink>
              <NavLink to="/timesheet">Табель</NavLink>
              <NavLink to="/journal">Журнал отметок</NavLink>
              <NavLink to="/staff">Сотрудники</NavLink>
              <NavLink to="/settings">Настройки школы</NavLink>
            </>
          )}
          <NavLink to="/me">Моя посещаемость</NavLink>
        </nav>
        <div className="sidebar-footer">
          <div className="user-name">{profile.full_name}</div>
          <div className="muted small">{isAdmin ? "Завуч / администратор" : "Учитель"}</div>
          <button className="link" onClick={signOut}>
            Выйти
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
