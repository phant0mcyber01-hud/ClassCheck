import React from "react";
import {
  CheckCircle2,
  Clock,
  FileSpreadsheet,
  MapPin,
  Plus,
  Radio,
  ScanFace,
  UserMinus,
  Users,
} from "lucide-react";
import { AdminTopBar } from "./SharedSidebar";

type StaffStatus = "present" | "late" | "finished" | "absent";

interface StaffRow {
  initials: string;
  avatarBg: string;
  name: string;
  role: string;
  branch: string;
  status: StaffStatus;
  firstIn: string;
  lastOut: string;
  faceScore?: string;
}

const BASE_ROWS: StaffRow[] = [
  {
    initials: "ДК",
    avatarBg: "#2D5BEF",
    name: "Дилноза Каримова",
    role: "Учитель",
    branch: "Основной корпус",
    status: "present",
    firstIn: "07:58",
    lastOut: "—",
    faceScore: "98%",
  },
  {
    initials: "ЭМ",
    avatarBg: "#1F9D5B",
    name: "Эльёр Мирзаев",
    role: "Учитель",
    branch: "Филиал №2 · Корпус Б",
    status: "present",
    firstIn: "08:04",
    lastOut: "—",
    faceScore: "97%",
  },
  {
    initials: "АД",
    avatarBg: "#2A57EC",
    name: "Ахметова Динара",
    role: "Завуч (Отчёты)",
    branch: "Основной корпус",
    status: "present",
    firstIn: "08:07",
    lastOut: "—",
    faceScore: "99%",
  },
  {
    initials: "ПА",
    avatarBg: "#D97706",
    name: "Петров Алексей",
    role: "Учитель",
    branch: "Филиал №2 · Корпус Б",
    status: "late",
    firstIn: "08:26",
    lastOut: "—",
    faceScore: "96%",
  },
  {
    initials: "ВО",
    avatarBg: "#DC2626",
    name: "Волкова Ольга",
    role: "Учитель",
    branch: "Основной корпус",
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
          backgroundColor: "#EAF6EF",
          color: "#14532D",
          fontSize: 11.5,
          fontWeight: 700,
        }}
      >
        <CheckCircle2 size={12} color="#1F9D5B" />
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
          backgroundColor: "#FFF4E0",
          color: "#7A4A00",
          fontSize: 11.5,
          fontWeight: 700,
        }}
      >
        <Clock size={12} color="#D97706" />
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
          backgroundColor: "#F1F2F5",
          color: "#4A5060",
          fontSize: 11.5,
          fontWeight: 600,
        }}
      >
        Завершил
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
        backgroundColor: "#FDECEC",
        color: "#9B2C2C",
        fontSize: 11.5,
        fontWeight: 700,
      }}
    >
      <UserMinus size={12} color="#DC2626" />
      Не пришёл
    </span>
  );
};

export const PresenceDashboardScreen: React.FC<{
  scale?: number;
  clicked?: boolean;
  clickPulse?: number;
  radarFrame?: number;
}> = ({ scale = 1, clicked = false, clickPulse = 0, radarFrame = 0 }) => {
  const pulseOpacity = 0.65 + Math.sin(radarFrame / 8) * 0.35;
  const rows: StaffRow[] = BASE_ROWS.map((row, idx) =>
    idx === 4 && clicked
      ? {
          ...row,
          status: "present",
          firstIn: "08:09",
          faceScore: "98%",
        }
      : row,
  );

  const kpis = [
    {
      label: "Всего в штате",
      value: "24",
      sub: "2 корпуса / филиала",
      bg: "#EEF2FE",
      color: "#2D5BEF",
      Icon: Users,
      highlight: false,
    },
    {
      label: "В школе сейчас",
      value: clicked ? "22" : "21",
      sub: "Камера + GPS подтверждены",
      bg: "#EAF6EF",
      color: "#1F9D5B",
      Icon: CheckCircle2,
      highlight: clicked && clickPulse > 0.1,
    },
    {
      label: "Опоздания",
      value: "1",
      sub: "Указана причина (пробки)",
      bg: "#FFF4E0",
      color: "#D97706",
      Icon: Clock,
      highlight: false,
    },
    {
      label: "Отсутствуют / Заявки",
      value: clicked ? "1" : "2",
      sub: "1 предупреждение о болезни",
      bg: "#FDECEC",
      color: "#DC2626",
      Icon: UserMinus,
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
          background:
            "linear-gradient(180deg, #2A57EC 0px, #3D6EF5 225px, #9DB6FA 310px, #EAF0FE 370px, #FFFFFF 435px)",
          color: "#111318",
          padding: "20px 32px 24px",
          boxSizing: "border-box",
          display: "flex",
          flexDirection: "column",
          gap: 18,
          fontFamily: '"Onest", "Segoe UI", -apple-system, BlinkMacSystemFont, Roboto, sans-serif',
        }}
      >
        <AdminTopBar activeKey="presence" />

        {/* Заголовок страницы на синем градиенте */}
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginTop: 4 }}>
          <div>
            <div style={{ fontSize: 30, fontWeight: 700, letterSpacing: "-0.025em", color: "#ffffff", lineHeight: 1.15 }}>
              Сегодня в школе
            </div>
            <div style={{ fontSize: 13.5, color: "#DCE5FF", marginTop: 4, display: "flex", alignItems: "center", gap: 8 }}>
              <span>Пятница, 11 декабря • Начало смены 08:10 • 2 филиала</span>
            </div>
          </div>

          <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
            <div
              style={{
                height: 40,
                padding: "0 14px",
                borderRadius: 9999,
                backgroundColor: "rgba(255, 255, 255, 0.18)",
                border: "1px solid rgba(255, 255, 255, 0.25)",
                display: "flex",
                alignItems: "center",
                gap: 7,
                fontSize: 13,
                fontWeight: 600,
                color: "#ffffff",
              }}
            >
              <span
                style={{
                  width: 8,
                  height: 8,
                  borderRadius: "9999px",
                  backgroundColor: "#7CF0A8",
                  opacity: pulseOpacity,
                }}
              />
              <Radio size={14} color="#ffffff" />
              <span>Realtime Sync</span>
            </div>

            <div
              style={{
                height: 40,
                padding: "0 16px",
                borderRadius: 14,
                backgroundColor: "rgba(255, 255, 255, 0.96)",
                color: "#111318",
                display: "flex",
                alignItems: "center",
                gap: 7,
                fontSize: 13.5,
                fontWeight: 600,
                boxShadow: "0 6px 18px rgba(16, 35, 120, 0.18)",
              }}
            >
              <FileSpreadsheet size={15} color="#1F9D5B" />
              <span>Скачать Excel</span>
            </div>

            <div
              style={{
                width: 176,
                height: 40,
                borderRadius: 14,
                backgroundColor: "#111318",
                color: "#ffffff",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                gap: 7,
                fontSize: 13.5,
                fontWeight: 600,
                boxShadow: isPressedNow
                  ? "0 0 26px rgba(255, 255, 255, 0.8)"
                  : "0 8px 20px rgba(17, 19, 24, 0.28)",
                transform: isPressedNow ? "scale(0.95)" : "scale(1)",
              }}
            >
              <Plus size={16} color="#ffffff" />
              <span>Отметить вручную</span>
            </div>
          </div>
        </div>

        {/* 4 Белых карточки KPI (.cg-card) */}
        <div style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: 16 }}>
          {kpis.map(({ label, value, sub, bg, color, Icon, highlight }) => (
            <div
              key={label}
              style={{
                borderRadius: 22,
                padding: "18px 20px",
                backgroundColor: "#ffffff",
                border: highlight ? "2px solid #1F9D5B" : "1px solid #EEF0F4",
                boxShadow: highlight
                  ? "0 14px 34px rgba(31, 157, 91, 0.22)"
                  : "0 10px 28px rgba(16, 24, 48, 0.08)",
                display: "flex",
                alignItems: "flex-start",
                justifyContent: "space-between",
              }}
            >
              <div>
                <div style={{ fontSize: 13.5, color: "#5A606C", fontWeight: 500 }}>{label}</div>
                <div
                  style={{
                    fontSize: 34,
                    fontWeight: 700,
                    color: "#111318",
                    marginTop: 6,
                    lineHeight: 1,
                    letterSpacing: "-0.03em",
                  }}
                >
                  {value}
                </div>
                <div style={{ fontSize: 12, color: "#5A606C", marginTop: 8 }}>{sub}</div>
              </div>
              <div
                style={{
                  width: 40,
                  height: 40,
                  borderRadius: 13,
                  backgroundColor: bg,
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  flexShrink: 0,
                }}
              >
                <Icon size={20} color={color} />
              </div>
            </div>
          ))}
        </div>

        {/* Таблица учителей в реальном времени */}
        <div
          style={{
            flex: 1,
            borderRadius: 24,
            backgroundColor: "#ffffff",
            border: "1px solid #EEF0F4",
            boxShadow: "0 12px 32px rgba(16, 24, 48, 0.07)",
            overflow: "hidden",
            display: "flex",
            flexDirection: "column",
          }}
        >
          <div
            style={{
              padding: "15px 22px",
              borderBottom: "1px solid #EEF0F4",
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
            }}
          >
            <div style={{ fontSize: 17, fontWeight: 700, color: "#111318" }}>Посещаемость сотрудников</div>
            <div style={{ display: "flex", gap: 6 }}>
              {[
                { label: "Все корпуса · 24", active: true },
                { label: "Основной · 16", active: false },
                { label: "Филиал №2 · 8", active: false },
              ].map((pill) => (
                <span
                  key={pill.label}
                  style={{
                    padding: "5px 12px",
                    borderRadius: 9999,
                    backgroundColor: pill.active ? "#EEF2FE" : "#F5F7FB",
                    color: pill.active ? "#2D5BEF" : "#5A606C",
                    fontSize: 12,
                    fontWeight: 600,
                  }}
                >
                  {pill.label}
                </span>
              ))}
            </div>
          </div>

          <div
            style={{
              display: "grid",
              gridTemplateColumns: "1.9fr 1.15fr 1.35fr 1fr 0.85fr 1fr",
              padding: "11px 22px",
              backgroundColor: "#F5F7FB",
              borderBottom: "1px solid #EEF0F4",
              fontSize: 12,
              fontWeight: 600,
              color: "#5A606C",
            }}
          >
            <div>Сотрудник</div>
            <div>Роль (RBAC)</div>
            <div>Корпус / Филиал</div>
            <div>Статус</div>
            <div>Приход</div>
            <div>Сверка</div>
          </div>

          <div style={{ flex: 1, display: "flex", flexDirection: "column" }}>
            {rows.map((row, idx) => {
              const isLiveUpdated = idx === 4 && clicked;
              return (
                <div
                  key={row.name}
                  style={{
                    display: "grid",
                    gridTemplateColumns: "1.9fr 1.15fr 1.35fr 1fr 0.85fr 1fr",
                    alignItems: "center",
                    padding: "0 22px",
                    flex: 1,
                    backgroundColor: isLiveUpdated ? "#F0FDF4" : "#ffffff",
                    borderBottom: idx < rows.length - 1 ? "1px solid #EEF0F4" : "none",
                    fontSize: 13.5,
                  }}
                >
                  <div style={{ display: "flex", alignItems: "center", gap: 11 }}>
                    <span
                      style={{
                        width: 32,
                        height: 32,
                        borderRadius: "9999px",
                        backgroundColor: row.avatarBg,
                        color: "#ffffff",
                        fontSize: 11.5,
                        fontWeight: 700,
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "center",
                        flexShrink: 0,
                      }}
                    >
                      {row.initials}
                    </span>
                    <span style={{ fontWeight: 600, color: "#111318" }}>{row.name}</span>
                  </div>

                  <div>
                    <span
                      style={{
                        padding: "4px 10px",
                        borderRadius: 9,
                        backgroundColor: "#F5F7FB",
                        color: "#4A5060",
                        fontSize: 12,
                        fontWeight: 600,
                      }}
                    >
                      {row.role}
                    </span>
                  </div>

                  <div style={{ display: "flex", alignItems: "center", gap: 5, fontSize: 12.5, color: "#4A5060" }}>
                    <MapPin size={13} color="#2D5BEF" />
                    <span>{row.branch}</span>
                  </div>

                  <div>
                    <StatusBadge status={row.status} />
                  </div>

                  <div
                    style={{
                      fontWeight: 700,
                      color: isLiveUpdated ? "#14532D" : row.firstIn === "—" ? "#94A3B8" : "#111318",
                      fontVariantNumeric: "tabular-nums",
                    }}
                  >
                    {row.firstIn}
                  </div>

                  <div>
                    {row.faceScore ? (
                      <span
                        style={{
                          display: "inline-flex",
                          alignItems: "center",
                          gap: 5,
                          padding: "4px 10px",
                          borderRadius: 9,
                          backgroundColor: "#EEF2FE",
                          color: "#2D5BEF",
                          fontSize: 12,
                          fontWeight: 700,
                        }}
                      >
                        <ScanFace size={13} color="#2D5BEF" />
                        {row.faceScore}
                      </span>
                    ) : (
                      <span style={{ fontSize: 12, color: "#94A3B8" }}>Ожидается</span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
};
