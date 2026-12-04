import React from "react";
import {
  Activity,
  CalendarDays,
  ClipboardList,
  Fingerprint,
  LogOut,
  LucideIcon,
  Settings,
  Smartphone,
  Sun,
  Terminal,
  UserCheck,
  Users,
} from "lucide-react";

export const ShieldCheckMarkSvg: React.FC<{ size?: number }> = ({ size = 20 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <path
      d="M12 2.5L4.5 5.6V11.4C4.5 16.25 7.7 20.68 12 22C16.3 20.68 19.5 16.25 19.5 11.4V5.6L12 2.5Z"
      stroke="#ffffff"
      strokeWidth="2"
      strokeLinejoin="round"
    />
    <path
      d="M9.2 12.1L11.2 14.1L15.1 10.2"
      stroke="#ffffff"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </svg>
);

const NAV_ITEMS: Array<{
  key: string;
  label: string;
  Icon: LucideIcon;
}> = [
  { key: "presence", label: "Монитор присутствия", Icon: Activity },
  { key: "timesheet", label: "Электронный табель", Icon: CalendarDays },
  { key: "logs", label: "Журнал отметок", Icon: ClipboardList },
  { key: "staff", label: "Сотрудники", Icon: Users },
  { key: "settings", label: "Настройки школы", Icon: Settings },
  { key: "gps", label: "Отметиться (GPS)", Icon: Fingerprint },
  { key: "my", label: "Моя посещаемость", Icon: UserCheck },
  { key: "apps", label: "Приложения (Android / iPhone / ПК)", Icon: Smartphone },
  { key: "dev", label: "Консоль разработчика", Icon: Terminal },
];

export const SchoolSidebar: React.FC<{
  activeKey: "presence" | "settings";
}> = ({ activeKey }) => {
  return (
    <div
      style={{
        width: 244,
        height: "100%",
        backgroundColor: "#061128",
        borderRight: "1px solid rgba(148, 163, 184, 0.14)",
        display: "flex",
        flexDirection: "column",
        justifyContent: "space-between",
        padding: "16px 12px",
        boxSizing: "border-box",
        flexShrink: 0,
      }}
    >
      <div>
        {/* Верхняя карточка школы */}
        <div
          style={{
            padding: "12px",
            borderRadius: 12,
            backgroundColor: "rgba(15, 29, 58, 0.9)",
            border: "1px solid rgba(59, 130, 246, 0.18)",
            marginBottom: 18,
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
            <div
              style={{
                width: 34,
                height: 34,
                borderRadius: 9,
                background: "linear-gradient(135deg, #3b82f6, #1d4ed8)",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                flexShrink: 0,
              }}
            >
              <ShieldCheckMarkSvg size={19} />
            </div>
            <div style={{ minWidth: 0 }}>
              <div style={{ fontSize: 13.5, fontWeight: 700, color: "#f8fafc", lineHeight: 1.2 }}>
                Школьный Табель
              </div>
              <div
                style={{
                  fontSize: 11,
                  color: "#94a3b8",
                  marginTop: 2,
                  whiteSpace: "nowrap",
                  overflow: "hidden",
                  textOverflow: "ellipsis",
                }}
              >
                Школа № 14 им. А. С. Пушк...
              </div>
            </div>
          </div>

          <div
            style={{
              marginTop: 10,
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              fontSize: 10.5,
              color: "#93c5fd",
            }}
          >
            <span
              style={{
                padding: "2px 8px",
                borderRadius: 6,
                backgroundColor: "rgba(30, 58, 138, 0.55)",
                border: "1px solid rgba(59, 130, 246, 0.28)",
                fontWeight: 600,
              }}
            >
              Asia/Tashkent
            </span>
            <span style={{ color: "#cbd5e1", fontWeight: 600 }}>с 08:30</span>
          </div>
        </div>

        {/* Навигация */}
        <div style={{ display: "flex", flexDirection: "column", gap: 5 }}>
          {NAV_ITEMS.map(({ key, label, Icon }) => {
            const isActive = key === activeKey;
            return (
              <div
                key={key}
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: 10,
                  padding: "9px 11px",
                  borderRadius: 9,
                  background: isActive
                    ? "linear-gradient(90deg, #1d4ed8 0%, #2563eb 100%)"
                    : "transparent",
                  boxShadow: isActive ? "0 6px 18px rgba(37, 99, 235, 0.38)" : "none",
                  color: isActive ? "#ffffff" : "#cbd5e1",
                  fontSize: 12.2,
                  fontWeight: isActive ? 600 : 500,
                  lineHeight: 1.25,
                }}
              >
                <Icon size={15} color={isActive ? "#ffffff" : "#64748b"} />
                <span style={{ flex: 1 }}>{label}</span>
              </div>
            );
          })}
        </div>
      </div>

      {/* Профиль пользователя и выход */}
      <div>
        <div
          style={{
            padding: "10px 11px",
            borderRadius: 11,
            backgroundColor: "rgba(15, 29, 58, 0.85)",
            border: "1px solid rgba(148, 163, 184, 0.14)",
            display: "flex",
            alignItems: "center",
            gap: 9,
            marginBottom: 10,
          }}
        >
          <div
            style={{
              width: 30,
              height: 30,
              borderRadius: "9999px",
              backgroundColor: "#1d4ed8",
              color: "#ffffff",
              fontSize: 11,
              fontWeight: 700,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              flexShrink: 0,
            }}
          >
            КА
          </div>
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ fontSize: 11.5, fontWeight: 600, color: "#f8fafc", whiteSpace: "nowrap" }}>
              Касымова Айгуль Ну...
            </div>
            <div style={{ fontSize: 10, color: "#94a3b8", marginTop: 1 }}>Разработчик</div>
          </div>
          <div
            style={{
              width: 24,
              height: 24,
              borderRadius: 7,
              backgroundColor: "rgba(30, 41, 59, 0.9)",
              border: "1px solid rgba(148, 163, 184, 0.18)",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              flexShrink: 0,
            }}
          >
            <Sun size={12} color="#93c5fd" />
          </div>
        </div>

        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: 8,
            padding: "5px 10px",
            fontSize: 11.5,
            fontWeight: 500,
            color: "#94a3b8",
          }}
        >
          <LogOut size={14} color="#64748b" />
          <span>Выйти из аккаунта</span>
        </div>
      </div>
    </div>
  );
};
