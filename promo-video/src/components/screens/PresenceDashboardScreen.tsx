import React from "react";
import {
  ArrowUpRight,
  Calendar,
  CheckCircle2,
  Clock,
  Plus,
  Radio,
  RefreshCw,
  Search,
  UserCheck,
  UserMinus,
  Users,
} from "lucide-react";
import { SchoolSidebar } from "./SharedSidebar";

type StaffStatus = "present" | "late" | "finished" | "absent";

interface StaffRow {
  initials: string;
  avatarBg: string;
  name: string;
  role: string;
  status: StaffStatus;
  firstIn: string;
  lastOut: string;
}

const BASE_ROWS: StaffRow[] = [
  {
    initials: "ИМ",
    avatarBg: "#2563eb",
    name: "Иванова Мария Петровна",
    role: "Учитель",
    status: "present",
    firstIn: "08:08",
    lastOut: "—",
  },
  {
    initials: "АД",
    avatarBg: "#1d4ed8",
    name: "Ахметова Динара Сериковна",
    role: "Завуч",
    status: "present",
    firstIn: "08:12",
    lastOut: "—",
  },
  {
    initials: "КА",
    avatarBg: "#3b82f6",
    name: "Касымова Айгуль Нурлановна",
    role: "Разработчик",
    status: "present",
    firstIn: "08:15",
    lastOut: "—",
  },
  {
    initials: "ПА",
    avatarBg: "#2563eb",
    name: "Петров Алексей Сергеевич",
    role: "Учитель",
    status: "late",
    firstIn: "08:42",
    lastOut: "—",
  },
  {
    initials: "СД",
    avatarBg: "#ea580c",
    name: "Сидоров Дмитрий Иванович",
    role: "Учитель",
    status: "finished",
    firstIn: "08:05",
    lastOut: "12:10",
  },
  {
    initials: "ВО",
    avatarBg: "#1d4ed8",
    name: "Волкова Ольга Андреевна",
    role: "Учитель",
    status: "absent",
    firstIn: "—",
    lastOut: "—",
  },
];

const StatusBadge: React.FC<{ status: StaffStatus }> = ({ status }) => {
  if (status === "present") {
    return (
      <span
        style={{
          display: "inline-flex",
          alignItems: "center",
          gap: 5,
          padding: "4px 10px",
          borderRadius: 9999,
          backgroundColor: "rgba(6, 78, 59, 0.55)",
          border: "1px solid rgba(52, 211, 153, 0.35)",
          color: "#34d399",
          fontSize: 11.5,
          fontWeight: 600,
        }}
      >
        <CheckCircle2 size={12} color="#34d399" />
        В школе
      </span>
    );
  }
  if (status === "late") {
    return (
      <span
        style={{
          display: "inline-flex",
          alignItems: "center",
          gap: 5,
          padding: "4px 10px",
          borderRadius: 9999,
          backgroundColor: "rgba(120, 53, 15, 0.45)",
          border: "1px solid rgba(251, 191, 36, 0.35)",
          color: "#fbbf24",
          fontSize: 11.5,
          fontWeight: 600,
        }}
      >
        <Clock size={12} color="#fbbf24" />
        Опоздал
      </span>
    );
  }
  if (status === "finished") {
    return (
      <span
        style={{
          display: "inline-flex",
          alignItems: "center",
          gap: 5,
          padding: "4px 10px",
          borderRadius: 9999,
          backgroundColor: "rgba(51, 65, 85, 0.6)",
          border: "1px solid rgba(148, 163, 184, 0.25)",
          color: "#cbd5e1",
          fontSize: 11.5,
          fontWeight: 600,
        }}
      >
        ✓ Завершил смену
      </span>
    );
  }
  return (
    <span
      style={{
        display: "inline-flex",
        alignItems: "center",
        gap: 5,
        padding: "4px 10px",
        borderRadius: 9999,
        backgroundColor: "rgba(127, 29, 29, 0.4)",
        border: "1px solid rgba(248, 113, 113, 0.35)",
        color: "#f87171",
        fontSize: 11.5,
        fontWeight: 600,
      }}
    >
      <UserMinus size={12} color="#f87171" />
      Отсутствует
    </span>
  );
};

export const PresenceDashboardScreen: React.FC<{
  scale?: number;
  clicked?: boolean;
  clickPulse?: number;
  radarFrame?: number;
}> = ({ scale = 1, clicked = false, clickPulse = 0, radarFrame = 0 }) => {
  const pulseOpacity = 0.6 + Math.sin(radarFrame / 8) * 0.4;
  const rows: StaffRow[] = BASE_ROWS.map((row, idx) =>
    idx === 5 && clicked
      ? {
          ...row,
          status: "present",
          firstIn: "08:08",
        }
      : row,
  );

  const kpis = [
    {
      label: "Всего активных",
      value: 6,
      accent: "#3b82f6",
      iconBg: "rgba(30, 58, 138, 0.45)",
      iconBorder: "rgba(59, 130, 246, 0.35)",
      Icon: Users,
      iconColor: "#60a5fa",
      highlight: false,
    },
    {
      label: "В школе",
      value: clicked ? 4 : 3,
      accent: "#10b981",
      iconBg: "rgba(6, 78, 59, 0.45)",
      iconBorder: "rgba(52, 211, 153, 0.35)",
      Icon: CheckCircle2,
      iconColor: "#34d399",
      highlight: clicked && clickPulse > 0.1,
    },
    {
      label: "Опоздал",
      value: 1,
      accent: "#f59e0b",
      iconBg: "rgba(120, 53, 15, 0.4)",
      iconBorder: "rgba(251, 191, 36, 0.35)",
      Icon: Clock,
      iconColor: "#fbbf24",
      highlight: false,
    },
    {
      label: "Отсутствует",
      value: clicked ? 0 : 1,
      accent: "#ef4444",
      iconBg: "rgba(127, 29, 29, 0.4)",
      iconBorder: "rgba(248, 113, 113, 0.35)",
      Icon: UserMinus,
      iconColor: "#f87171",
      highlight: false,
    },
    {
      label: "Завершил смену",
      value: 1,
      accent: "#64748b",
      iconBg: "rgba(51, 65, 85, 0.45)",
      iconBorder: "rgba(148, 163, 184, 0.28)",
      Icon: UserCheck,
      iconColor: "#cbd5e1",
      highlight: false,
    },
  ];

  const isPressedNow = clicked && clickPulse > 0 && clickPulse < 0.4;

  return (
    <div
      style={{
        width: 1320 * scale,
        height: 825 * scale,
        overflow: "hidden",
        position: "relative",
      }}
    >
      <div
        style={{
          width: 1320,
          height: 825,
          transform: scale !== 1 ? `scale(${scale})` : undefined,
          transformOrigin: "top left",
          backgroundColor: "#030816",
          color: "#f8fafc",
          display: "flex",
          fontFamily: 'Inter, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif',
        }}
      >
        <SchoolSidebar activeKey="presence" />

        {/* Основная область */}
        <div
          style={{
            flex: 1,
            padding: "24px 30px",
            boxSizing: "border-box",
            display: "flex",
            flexDirection: "column",
            gap: 18,
          }}
        >
          {/* Шапка */}
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", height: 48 }}>
            <div>
              <div style={{ fontSize: 25, fontWeight: 800, letterSpacing: "-0.02em", color: "#f8fafc", lineHeight: 1.2 }}>
                Монитор присутствия
              </div>
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: 6,
                  fontSize: 12.5,
                  color: "#94a3b8",
                  marginTop: 4,
                }}
              >
                <Clock size={13} color="#64748b" />
                <span>Начало смены: 08:30 (Asia/Tashkent)</span>
              </div>
            </div>

            <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
              <div
                style={{
                  height: 36,
                  padding: "0 14px",
                  borderRadius: 9999,
                  backgroundColor: "rgba(15, 37, 71, 0.88)",
                  border: "1px solid rgba(59, 130, 246, 0.35)",
                  display: "flex",
                  alignItems: "center",
                  gap: 8,
                  fontSize: 12.5,
                  fontWeight: 600,
                  color: "#93c5fd",
                }}
              >
                <span
                  style={{
                    width: 8,
                    height: 8,
                    borderRadius: "9999px",
                    backgroundColor: "#3b82f6",
                    opacity: pulseOpacity,
                    boxShadow: "0 0 8px #3b82f6",
                  }}
                />
                <Radio size={14} color="#60a5fa" />
                <span>Обновление в реальном времени</span>
              </div>

              <div
                style={{
                  width: 172,
                  height: 38,
                  borderRadius: 10,
                  background: "linear-gradient(90deg, #2563eb 0%, #3b82f6 100%)",
                  boxShadow: isPressedNow
                    ? "0 0 28px rgba(59, 130, 246, 0.85)"
                    : "0 8px 22px rgba(37, 99, 235, 0.42)",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  gap: 7,
                  fontSize: 13.5,
                  fontWeight: 700,
                  color: "#ffffff",
                  transform: isPressedNow ? "scale(0.95)" : "scale(1)",
                }}
              >
                <Plus size={16} color="#ffffff" />
                <span>Добавить отметку</span>
              </div>
            </div>
          </div>

          {/* 5 карточек KPI */}
          <div style={{ display: "grid", gridTemplateColumns: "repeat(5, 1fr)", gap: 14 }}>
            {kpis.map(({ label, value, accent, iconBg, iconBorder, Icon, iconColor, highlight }) => (
              <div
                key={label}
                style={{
                  position: "relative",
                  borderRadius: 12,
                  padding: "16px 16px 14px 18px",
                  backgroundColor: highlight ? "rgba(6, 78, 59, 0.35)" : "#0b1428",
                  border: highlight
                    ? "1px solid rgba(52, 211, 153, 0.7)"
                    : "1px solid rgba(148, 163, 184, 0.14)",
                  boxShadow: highlight ? "0 0 26px rgba(16, 185, 129, 0.25)" : "none",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                  overflow: "hidden",
                }}
              >
                <div
                  style={{
                    position: "absolute",
                    left: 0,
                    top: 0,
                    bottom: 0,
                    width: 4,
                    backgroundColor: accent,
                  }}
                />
                <div>
                  <div style={{ fontSize: 12, color: "#94a3b8", fontWeight: 500 }}>{label}</div>
                  <div style={{ fontSize: 27, fontWeight: 800, color: "#f8fafc", marginTop: 6, lineHeight: 1 }}>
                    {value}
                  </div>
                </div>
                <div
                  style={{
                    width: 34,
                    height: 34,
                    borderRadius: 9,
                    backgroundColor: iconBg,
                    border: `1px solid ${iconBorder}`,
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                  }}
                >
                  <Icon size={17} color={iconColor} />
                </div>
              </div>
            ))}
          </div>

          {/* Панель фильтрации */}
          <div
            style={{
              borderRadius: 12,
              padding: "14px 18px",
              backgroundColor: "#0b1428",
              border: "1px solid rgba(148, 163, 184, 0.14)",
              display: "flex",
              alignItems: "flex-end",
              gap: 16,
            }}
          >
            <div style={{ width: 170 }}>
              <div style={{ fontSize: 11.5, color: "#cbd5e1", fontWeight: 600, marginBottom: 6 }}>Дата</div>
              <div
                style={{
                  height: 36,
                  borderRadius: 8,
                  border: "1px solid rgba(148, 163, 184, 0.2)",
                  backgroundColor: "#061022",
                  padding: "0 12px",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                  fontSize: 13,
                  color: "#e2e8f0",
                }}
              >
                <span>03.12.2026</span>
                <Calendar size={14} color="#94a3b8" />
              </div>
            </div>

            <div style={{ width: 320 }}>
              <div style={{ fontSize: 11.5, color: "#cbd5e1", fontWeight: 600, marginBottom: 6 }}>
                Поиск сотрудника
              </div>
              <div
                style={{
                  height: 36,
                  borderRadius: 8,
                  border: "1px solid rgba(148, 163, 184, 0.2)",
                  backgroundColor: "#061022",
                  padding: "0 12px",
                  display: "flex",
                  alignItems: "center",
                  gap: 8,
                  fontSize: 13,
                  color: "#64748b",
                }}
              >
                <Search size={14} color="#64748b" />
                <span>ФИО...</span>
              </div>
            </div>

            <div
              style={{
                height: 36,
                padding: "0 16px",
                borderRadius: 8,
                backgroundColor: "#13203b",
                border: "1px solid rgba(148, 163, 184, 0.22)",
                display: "flex",
                alignItems: "center",
                gap: 7,
                fontSize: 13,
                fontWeight: 600,
                color: "#e2e8f0",
              }}
            >
              <RefreshCw size={14} color="#cbd5e1" />
              <span>Обновить</span>
            </div>
          </div>

          {/* Таблица присутствия */}
          <div
            style={{
              flex: 1,
              borderRadius: 12,
              backgroundColor: "#0b1428",
              border: "1px solid rgba(148, 163, 184, 0.14)",
              overflow: "hidden",
              display: "flex",
              flexDirection: "column",
            }}
          >
            {/* Заголовки колонок */}
            <div
              style={{
                display: "grid",
                gridTemplateColumns: "2.2fr 1fr 1.25fr 1fr 1fr 1.25fr",
                padding: "13px 20px",
                backgroundColor: "#111c34",
                borderBottom: "1px solid rgba(148, 163, 184, 0.14)",
                fontSize: 11,
                fontWeight: 700,
                letterSpacing: "0.05em",
                color: "#94a3b8",
              }}
            >
              <div>СОТРУДНИК</div>
              <div>РОЛЬ</div>
              <div>СТАТУС</div>
              <div>ПЕРВЫЙ ПРИХОД</div>
              <div>ПОСЛЕДНИЙ УХОД</div>
              <div>ДЕЙСТВИЯ</div>
            </div>

            {/* Строки */}
            <div style={{ flex: 1, display: "flex", flexDirection: "column" }}>
              {rows.map((row, idx) => {
                const isLiveUpdated = idx === 5 && clicked;
                return (
                  <div
                    key={row.name}
                    style={{
                      display: "grid",
                      gridTemplateColumns: "2.2fr 1fr 1.25fr 1fr 1fr 1.25fr",
                      alignItems: "center",
                      padding: "0 20px",
                      flex: 1,
                      backgroundColor: isLiveUpdated ? "rgba(6, 78, 59, 0.22)" : "transparent",
                      borderBottom:
                        idx < rows.length - 1 ? "1px solid rgba(148, 163, 184, 0.08)" : "none",
                      fontSize: 13,
                    }}
                  >
                    <div style={{ display: "flex", alignItems: "center", gap: 11 }}>
                      <span
                        style={{
                          width: 28,
                          height: 28,
                          borderRadius: "9999px",
                          backgroundColor: row.avatarBg,
                          color: "#ffffff",
                          fontSize: 10.5,
                          fontWeight: 700,
                          display: "flex",
                          alignItems: "center",
                          justifyContent: "center",
                          flexShrink: 0,
                        }}
                      >
                        {row.initials}
                      </span>
                      <span style={{ fontWeight: 600, color: "#f8fafc" }}>{row.name}</span>
                    </div>

                    <div>
                      <span
                        style={{
                          padding: "4px 10px",
                          borderRadius: 7,
                          backgroundColor: "#16223c",
                          border: "1px solid rgba(148, 163, 184, 0.16)",
                          color: "#cbd5e1",
                          fontSize: 11.5,
                          fontWeight: 500,
                        }}
                      >
                        {row.role}
                      </span>
                    </div>

                    <div>
                      <StatusBadge status={row.status} />
                    </div>

                    <div
                      style={{
                        fontWeight: 600,
                        color: isLiveUpdated ? "#34d399" : row.firstIn === "—" ? "#64748b" : "#e2e8f0",
                      }}
                    >
                      {row.firstIn}
                    </div>

                    <div style={{ fontWeight: 500, color: row.lastOut === "—" ? "#64748b" : "#e2e8f0" }}>
                      {row.lastOut}
                    </div>

                    <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
                      <span
                        style={{
                          padding: "5px 11px",
                          borderRadius: 7,
                          backgroundColor: "#2563eb",
                          color: "#ffffff",
                          fontSize: 11.5,
                          fontWeight: 600,
                          display: "inline-flex",
                          alignItems: "center",
                          gap: 4,
                        }}
                      >
                        <Plus size={12} color="#ffffff" />
                        Отметка
                      </span>
                      <span
                        style={{
                          fontSize: 12,
                          color: "#93c5fd",
                          fontWeight: 500,
                          display: "inline-flex",
                          alignItems: "center",
                          gap: 3,
                        }}
                      >
                        Журнал
                        <ArrowUpRight size={12} color="#60a5fa" />
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
