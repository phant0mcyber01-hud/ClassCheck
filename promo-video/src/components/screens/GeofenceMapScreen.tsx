import React from "react";
import { Building2, Clock, Hexagon, MapPin, Pentagon, Plus, Radio, Save, Square } from "lucide-react";
import { AdminTopBar } from "./SharedSidebar";

const POLY_POINTS: Array<[number, number]> = [
  [210, 46],
  [120, 126],
  [154, 232],
  [268, 232],
  [302, 126],
];

export const GeofenceMapScreen: React.FC<{
  scale?: number;
  polyProgress?: number;
  radarFrame?: number;
}> = ({ scale = 1, polyProgress = 1, radarFrame = 0 }) => {
  const polyPointsStr = POLY_POINTS.map((p) => p.join(",")).join(" ");
  const pulse = (radarFrame % 45) / 45;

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
          gap: 16,
          fontFamily: '"Onest", "Segoe UI", -apple-system, BlinkMacSystemFont, Roboto, sans-serif',
        }}
      >
        <AdminTopBar activeKey="settings" />

        {/* Заголовок */}
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginTop: 2 }}>
          <div>
            <div style={{ fontSize: 28, fontWeight: 700, letterSpacing: "-0.025em", color: "#ffffff" }}>
              Настройки школы и филиалов
            </div>
            <div style={{ fontSize: 13.5, color: "#DCE5FF", marginTop: 3 }}>
              Несколько корпусов и филиалов, спутниковые контуры и график смен
            </div>
          </div>

          {/* Селектор филиалов (новая функция!) */}
          <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
            <span
              style={{
                padding: "8px 14px",
                borderRadius: 12,
                backgroundColor: "#ffffff",
                color: "#111318",
                fontSize: 13,
                fontWeight: 700,
                boxShadow: "0 4px 12px rgba(16, 35, 120, 0.16)",
              }}
            >
              Основной корпус · 5 точек
            </span>
            <span
              style={{
                padding: "8px 14px",
                borderRadius: 12,
                backgroundColor: "rgba(255, 255, 255, 0.2)",
                border: "1px solid rgba(255, 255, 255, 0.3)",
                color: "#ffffff",
                fontSize: 13,
                fontWeight: 600,
              }}
            >
              Филиал №2 · Корпус Б
            </span>
            <span
              style={{
                padding: "8px 14px",
                borderRadius: 12,
                backgroundColor: "#111318",
                color: "#ffffff",
                fontSize: 13,
                fontWeight: 600,
                display: "inline-flex",
                alignItems: "center",
                gap: 5,
              }}
            >
              <Plus size={14} color="#ffffff" />
              Добавить филиал
            </span>
          </div>
        </div>

        {/* 2 белых карточки настроек */}
        <div style={{ flex: 1, display: "grid", gridTemplateColumns: "0.95fr 1.15fr", gap: 18 }}>
          {/* Левая карточка */}
          <div
            style={{
              borderRadius: 24,
              backgroundColor: "#ffffff",
              border: "1px solid #EEF0F4",
              boxShadow: "0 14px 36px rgba(16, 24, 48, 0.08)",
              padding: "20px 22px",
              display: "flex",
              flexDirection: "column",
              gap: 14,
            }}
          >
            <div>
              <div style={{ display: "flex", alignItems: "center", gap: 6, fontSize: 13, fontWeight: 600, color: "#111318", marginBottom: 6 }}>
                <Building2 size={14} color="#2D5BEF" />
                <span>Школа / корпус</span>
              </div>
              <div
                style={{
                  height: 42,
                  borderRadius: 12,
                  backgroundColor: "#F5F7FB",
                  border: "1px solid #DDE1E8",
                  padding: "0 12px",
                  display: "flex",
                  alignItems: "center",
                  fontSize: 14,
                  fontWeight: 600,
                  color: "#111318",
                }}
              >
                НОУ «Новое Поколение» (Основной корпус)
              </div>
            </div>

            <div>
              <div style={{ fontSize: 13, fontWeight: 600, color: "#111318", marginBottom: 7 }}>Режим геозоны</div>
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
                <div
                  style={{
                    height: 40,
                    borderRadius: 12,
                    backgroundColor: "#EEF2FE",
                    border: "1.5px solid #2D5BEF",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    gap: 6,
                    fontSize: 12.5,
                    fontWeight: 700,
                    color: "#2D5BEF",
                  }}
                >
                  <Hexagon size={14} color="#2D5BEF" />
                  <span>Контур (полигон)</span>
                </div>
                <div
                  style={{
                    height: 40,
                    borderRadius: 12,
                    backgroundColor: "#F5F7FB",
                    border: "1px solid #DDE1E8",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    gap: 6,
                    fontSize: 12.5,
                    fontWeight: 600,
                    color: "#5A606C",
                  }}
                >
                  <Radio size={14} color="#5A606C" />
                  <span>Круг (до 400 м)</span>
                </div>
              </div>
            </div>

            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
              <div>
                <div style={{ display: "flex", alignItems: "center", gap: 5, fontSize: 12, fontWeight: 600, color: "#5A606C", marginBottom: 5 }}>
                  <MapPin size={12} color="#2D5BEF" />
                  <span>Широта</span>
                </div>
                <div
                  style={{
                    height: 40,
                    borderRadius: 12,
                    backgroundColor: "#F5F7FB",
                    border: "1px solid #DDE1E8",
                    padding: "0 12px",
                    display: "flex",
                    alignItems: "center",
                    fontSize: 13.5,
                    fontWeight: 600,
                    fontFamily: '"JetBrains Mono", monospace',
                  }}
                >
                  41.3111
                </div>
              </div>
              <div>
                <div style={{ display: "flex", alignItems: "center", gap: 5, fontSize: 12, fontWeight: 600, color: "#5A606C", marginBottom: 5 }}>
                  <MapPin size={12} color="#2D5BEF" />
                  <span>Долгота</span>
                </div>
                <div
                  style={{
                    height: 40,
                    borderRadius: 12,
                    backgroundColor: "#F5F7FB",
                    border: "1px solid #DDE1E8",
                    padding: "0 12px",
                    display: "flex",
                    alignItems: "center",
                    fontSize: 13.5,
                    fontWeight: 600,
                    fontFamily: '"JetBrains Mono", monospace',
                  }}
                >
                  69.2797
                </div>
              </div>
            </div>

            {/* Список активных филиалов */}
            <div
              style={{
                borderRadius: 16,
                backgroundColor: "#F5F7FB",
                border: "1px solid #EEF0F4",
                padding: "12px 14px",
                display: "flex",
                flexDirection: "column",
                gap: 8,
              }}
            >
              <div style={{ fontSize: 12, fontWeight: 700, color: "#2D5BEF" }}>АКТИВНЫЕ ФИЛИАЛЫ (MULTI-GEOFENCE)</div>
              <div style={{ display: "flex", justifyContent: "space-between", fontSize: 13, fontWeight: 600 }}>
                <span>1. Основной корпус</span>
                <span style={{ color: "#14532D" }}>Контур · ~23 779 м²</span>
              </div>
              <div style={{ display: "flex", justifyContent: "space-between", fontSize: 13, fontWeight: 600 }}>
                <span>2. Филиал №2 (Корпус Б)</span>
                <span style={{ color: "#2D5BEF" }}>Радиус · 120 м</span>
              </div>
            </div>

            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
              <div>
                <div style={{ display: "flex", alignItems: "center", gap: 5, fontSize: 12, fontWeight: 600, color: "#5A606C", marginBottom: 5 }}>
                  <Clock size={12} color="#2D5BEF" />
                  <span>Начало смены</span>
                </div>
                <div
                  style={{
                    height: 40,
                    borderRadius: 12,
                    backgroundColor: "#F5F7FB",
                    border: "1px solid #DDE1E8",
                    padding: "0 12px",
                    display: "flex",
                    alignItems: "center",
                    fontSize: 14,
                    fontWeight: 700,
                  }}
                >
                  08:10
                </div>
              </div>
              <div>
                <div style={{ fontSize: 12, fontWeight: 600, color: "#5A606C", marginBottom: 5 }}>Часовой пояс</div>
                <div
                  style={{
                    height: 40,
                    borderRadius: 12,
                    backgroundColor: "#F5F7FB",
                    border: "1px solid #DDE1E8",
                    padding: "0 12px",
                    display: "flex",
                    alignItems: "center",
                    fontSize: 13.5,
                    fontWeight: 600,
                  }}
                >
                  Asia/Tashkent
                </div>
              </div>
            </div>

            <div style={{ marginTop: "auto" }}>
              <div
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: 8,
                  padding: "11px 20px",
                  borderRadius: 14,
                  backgroundColor: "#2D5BEF",
                  color: "#ffffff",
                  fontSize: 14,
                  fontWeight: 600,
                  boxShadow: "0 8px 20px rgba(45, 91, 239, 0.3)",
                }}
              >
                <Save size={15} color="#ffffff" />
                <span>Сохранить настройки и филиалы</span>
              </div>
            </div>
          </div>

          {/* Правая карточка: Спутниковая карта + 2 корпуса */}
          <div
            style={{
              borderRadius: 24,
              backgroundColor: "#ffffff",
              border: "1px solid #EEF0F4",
              boxShadow: "0 14px 36px rgba(16, 24, 48, 0.08)",
              padding: "18px 20px",
              display: "flex",
              flexDirection: "column",
              gap: 12,
            }}
          >
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
              <div>
                <div style={{ fontSize: 11.5, fontWeight: 700, color: "#2D5BEF", letterSpacing: "0.06em" }}>
                  СПУТНИКОВАЯ КАРТА ESRI • MULTI-BRANCH
                </div>
                <div style={{ fontSize: 17, fontWeight: 700, color: "#111318", marginTop: 2 }}>
                  Контур территории и филиал №2
                </div>
              </div>
              <span
                style={{
                  padding: "5px 12px",
                  borderRadius: 9999,
                  backgroundColor: "#EAF6EF",
                  color: "#14532D",
                  fontSize: 12,
                  fontWeight: 700,
                }}
              >
                5 точек · ~23 779 м²
              </span>
            </div>

            {/* Инструменты */}
            <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
              <span
                style={{
                  padding: "6px 11px",
                  borderRadius: 10,
                  backgroundColor: "#F5F7FB",
                  border: "1px solid #DDE1E8",
                  fontSize: 12,
                  fontWeight: 600,
                  display: "inline-flex",
                  alignItems: "center",
                  gap: 5,
                }}
              >
                <Square size={12} color="#5A606C" /> 4-угольник
              </span>
              <span
                style={{
                  padding: "6px 11px",
                  borderRadius: 10,
                  backgroundColor: "#EEF2FE",
                  border: "1.5px solid #2D5BEF",
                  color: "#2D5BEF",
                  fontSize: 12,
                  fontWeight: 700,
                  display: "inline-flex",
                  alignItems: "center",
                  gap: 5,
                }}
              >
                <Pentagon size={12} color="#2D5BEF" /> 5-угольник
              </span>
              <span
                style={{
                  marginLeft: "auto",
                  padding: "5px 11px",
                  borderRadius: 10,
                  backgroundColor: "#2D5BEF",
                  color: "#ffffff",
                  fontSize: 12,
                  fontWeight: 600,
                }}
              >
                Гибрид (Спутник)
              </span>
            </div>

            {/* Векторная спутниковая карта */}
            <div
              style={{
                position: "relative",
                flex: 1,
                borderRadius: 18,
                overflow: "hidden",
                border: "1px solid #DDE1E8",
                backgroundColor: "#0e1d1b",
              }}
            >
              <svg
                width="100%"
                height="100%"
                viewBox="0 0 500 290"
                preserveAspectRatio="xMidYMid slice"
                style={{ display: "block" }}
              >
                <defs>
                  <linearGradient id="satLand2" x1="0%" y1="0%" x2="100%" y2="100%">
                    <stop offset="0%" stopColor="#14231d" />
                    <stop offset="50%" stopColor="#172822" />
                    <stop offset="100%" stopColor="#0f1c1b" />
                  </linearGradient>
                </defs>

                <rect width="500" height="290" fill="url(#satLand2)" />
                <path d="M0,78 L160,44 L360,22 L500,62 L500,96 L360,54 L160,76 L0,112 Z" fill="#1e293b" opacity="0.88" />
                <path d="M58,0 L124,290 L152,290 L86,0 Z" fill="#1e293b" opacity="0.88" />
                <path d="M352,0 L422,290 L450,290 L380,0 Z" fill="#1e293b" opacity="0.88" />

                {/* Школьный кампус (Основной корпус) */}
                <rect x="164" y="92" width="102" height="122" rx="8" fill="#1f2d27" stroke="#2d443b" strokeWidth="1.5" />
                <polygon points="174,108 256,108 256,132 232,132 232,122 196,122 196,154 174,154" fill="#475569" stroke="#94a3b8" strokeWidth="1.1" />
                <text x="172" y="182" fill="#e2e8f0" fontSize="9.5" fontWeight="700">
                  Основной корпус
                </text>

                {/* Второй филиал справа */}
                <circle
                  cx="412"
                  cy="164"
                  r={52 * Math.min(1, polyProgress * 1.2)}
                  fill="rgba(31, 157, 91, 0.2)"
                  stroke="#34D399"
                  strokeWidth="2.2"
                  strokeDasharray="6 4"
                />
                <rect x="394" y="150" width="36" height="26" rx="4" fill="#475569" stroke="#cbd5e1" strokeWidth="1" />
                <circle cx="412" cy="164" r="4.5" fill="#1F9D5B" stroke="#ffffff" strokeWidth="1.5" />
                <text x="372" y="232" fill="#A7F3D0" fontSize="9.5" fontWeight="700">
                  Филиал №2 (Корпус Б)
                </text>

                {/* 5-угольная геозона основного корпуса */}
                <polygon
                  points={polyPointsStr}
                  fill="rgba(45, 91, 239, 0.24)"
                  stroke="#60A5FA"
                  strokeWidth="2.8"
                  strokeLinejoin="round"
                  strokeDasharray="760"
                  strokeDashoffset={760 * (1 - polyProgress)}
                />

                {/* Радарная волна GPS */}
                <circle
                  cx="212"
                  cy="148"
                  r={6 + pulse * 24}
                  fill="none"
                  stroke="#34D399"
                  strokeWidth="1.5"
                  opacity={(1 - pulse) * 0.75}
                />
                <circle cx="212" cy="148" r="5" fill="#1F9D5B" stroke="#ffffff" strokeWidth="1.8" />

                {/* 5 вершин полигона */}
                {POLY_POINTS.map(([cx, cy], idx) => {
                  const nodeScale = Math.min(1, Math.max(0, polyProgress * 5 - idx * 0.65));
                  return (
                    <g key={idx} transform={`translate(${cx}, ${cy}) scale(${nodeScale})`}>
                      <circle r="10.5" fill="#2D5BEF" stroke="#ffffff" strokeWidth="2" />
                      <text y="3.5" textAnchor="middle" fill="#ffffff" fontSize="10" fontWeight="800">
                        {idx + 1}
                      </text>
                    </g>
                  );
                })}
              </svg>

              <div
                style={{
                  position: "absolute",
                  right: 10,
                  bottom: 8,
                  padding: "3px 9px",
                  borderRadius: 6,
                  backgroundColor: "rgba(17, 19, 24, 0.8)",
                  color: "#e2e8f0",
                  fontSize: 10,
                  fontWeight: 600,
                }}
              >
                Esri World Imagery • Основной корпус + Филиал №2
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
