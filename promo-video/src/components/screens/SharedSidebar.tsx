import React from "react";
import { LogOut, Moon, Sun } from "lucide-react";

/**
 * Официальный векторный логотип АИС «Я Здесь» (белый скруглённый квадрат + синяя рамка сканера с улыбкой).
 */
export const YaZdesLogo: React.FC<{ size?: number; inverted?: boolean }> = ({
  size = 40,
  inverted = false,
}) => (
  <span
    style={{
      display: "inline-flex",
      alignItems: "center",
      justifyContent: "center",
      width: size,
      height: size,
      borderRadius: Math.round(size * 0.28),
      backgroundColor: inverted ? "#2D5BEF" : "#ffffff",
      boxShadow: inverted
        ? "0 10px 24px rgba(45, 91, 239, 0.35)"
        : "0 6px 16px rgba(16, 35, 120, 0.18)",
      flexShrink: 0,
    }}
  >
    <svg
      width={Math.round(size * 0.56)}
      height={Math.round(size * 0.56)}
      viewBox="0 0 24 24"
      fill="none"
      stroke={inverted ? "#ffffff" : "#2D5BEF"}
      strokeWidth="2.15"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M3 7V5a2 2 0 0 1 2-2h2M17 3h2a2 2 0 0 1 2 2v2M21 17v2a2 2 0 0 1-2 2h-2M7 21H5a2 2 0 0 1-2-2v-2" />
      <path d="M9 15c.8.8 1.8 1.2 3 1.2s2.2-.4 3-1.2" />
    </svg>
  </span>
);

export const ShieldCheckMarkSvg = YaZdesLogo;

const ADMIN_TABS: Array<{ key: string; label: string }> = [
  { key: "presence", label: "Сегодня" },
  { key: "timesheet", label: "Отчёты" },
  { key: "journal", label: "Журнал" },
  { key: "staff", label: "Учителя" },
  { key: "settings", label: "Настройки" },
  { key: "checkin", label: "Отметиться" },
  { key: "dev", label: "Консоль" },
];

/**
 * Верхняя навигация нового дизайна «Я Здесь» (cg-admin-shell pill-навигация на синем градиенте).
 */
export const AdminTopBar: React.FC<{
  activeKey: "presence" | "timesheet" | "settings";
  theme?: "light" | "dark";
}> = ({ activeKey, theme = "light" }) => {
  const isDark = theme === "dark";
  return (
    <div
      style={{
        display: "flex",
        alignItems: "center",
        justifyContent: "space-between",
        gap: 14,
        height: 52,
      }}
    >
      {/* Бренд слева */}
      <div style={{ display: "flex", alignItems: "center", gap: 11 }}>
        <YaZdesLogo size={40} />
        <div>
          <div style={{ fontSize: 19, fontWeight: 700, color: "#ffffff", lineHeight: 1.15 }}>Я Здесь</div>
          <div style={{ fontSize: 12, color: "#DCE5FF", marginTop: 1 }}>НОУ «Новое Поколение»</div>
        </div>
      </div>

      {/* Плавающая pill-навигация */}
      <div
        style={{
          display: "flex",
          alignItems: "center",
          gap: 4,
          padding: 4,
          borderRadius: 9999,
          backgroundColor: "rgba(255, 255, 255, 0.16)",
          border: "1px solid rgba(255, 255, 255, 0.18)",
          backdropFilter: "blur(8px)",
        }}
      >
        {ADMIN_TABS.map((item) => {
          const active = item.key === activeKey;
          return (
            <div
              key={item.key}
              style={{
                height: 36,
                padding: "0 15px",
                borderRadius: 9999,
                display: "flex",
                alignItems: "center",
                backgroundColor: active ? "#ffffff" : "transparent",
                color: active ? "#111318" : "#ffffff",
                fontSize: 13.5,
                fontWeight: active ? 700 : 500,
                boxShadow: active ? "0 3px 10px rgba(16, 24, 48, 0.14)" : "none",
              }}
            >
              {item.label}
            </div>
          );
        })}
      </div>

      {/* Действия справа */}
      <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
        <div
          style={{
            width: 38,
            height: 38,
            borderRadius: "9999px",
            backgroundColor: "rgba(255, 255, 255, 0.16)",
            border: "1px solid rgba(255, 255, 255, 0.25)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          {isDark ? <Sun size={15} color="#ffffff" /> : <Moon size={15} color="#ffffff" />}
        </div>
        <div
          style={{
            width: 40,
            height: 40,
            borderRadius: "9999px",
            backgroundColor: "rgba(255, 255, 255, 0.22)",
            border: "2px solid rgba(255, 255, 255, 0.65)",
            color: "#ffffff",
            fontSize: 13.5,
            fontWeight: 700,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          АР
        </div>
        <div
          style={{
            width: 38,
            height: 38,
            borderRadius: "9999px",
            backgroundColor: "rgba(255, 255, 255, 0.16)",
            border: "1px solid rgba(255, 255, 255, 0.25)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <LogOut size={15} color="#ffffff" />
        </div>
      </div>
    </div>
  );
};
