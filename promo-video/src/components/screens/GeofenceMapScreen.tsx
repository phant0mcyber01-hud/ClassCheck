import React from "react";
import {
  Building2,
  Clock,
  Crosshair,
  ExternalLink,
  Globe,
  Hexagon,
  MapPin,
  Pentagon,
  Radio,
  RotateCcw,
  Save,
  Square,
  Trash2,
} from "lucide-react";
import { SchoolSidebar } from "./SharedSidebar";

const POLY_POINTS: Array<[number, number]> = [
  [248, 42],
  [148, 128],
  [184, 242],
  [308, 242],
  [348, 128],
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
          backgroundColor: "#030816",
          color: "#f8fafc",
          display: "flex",
          fontFamily: 'Inter, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif',
        }}
      >
        <SchoolSidebar activeKey="settings" />

        <div
          style={{
            flex: 1,
            padding: "24px 28px",
            boxSizing: "border-box",
            display: "flex",
            flexDirection: "column",
            gap: 18,
          }}
        >
          {/* Заголовок */}
          <div>
            <div style={{ fontSize: 24, fontWeight: 800, letterSpacing: "-0.02em", color: "#f8fafc" }}>
              Настройки школы и геозоны
            </div>
            <div style={{ fontSize: 12.5, color: "#94a3b8", marginTop: 4 }}>
              Интерактивная спутниковая карта, границы территории (4-угольник / 5-угольник / полигон) и график смены
            </div>
          </div>

          {/* 2 колонки */}
          <div
            style={{
              flex: 1,
              display: "grid",
              gridTemplateColumns: "1fr 1.08fr",
              gap: 20,
              alignItems: "stretch",
            }}
          >
            {/* Левая колонка: Настройки */}
            <div
              style={{
                borderRadius: 14,
                backgroundColor: "#0b1428",
                border: "1px solid rgba(148, 163, 184, 0.14)",
                padding: "20px",
                display: "flex",
                flexDirection: "column",
                gap: 15,
              }}
            >
              <div>
                <div style={{ display: "flex", alignItems: "center", gap: 6, fontSize: 12, fontWeight: 600, color: "#cbd5e1", marginBottom: 6 }}>
                  <Building2 size={13} color="#60a5fa" />
                  <span>Название школы</span>
                </div>
                <div
                  style={{
                    height: 38,
                    borderRadius: 9,
                    backgroundColor: "#061022",
                    border: "1px solid rgba(148, 163, 184, 0.2)",
                    padding: "0 12px",
                    display: "flex",
                    alignItems: "center",
                    fontSize: 13,
                    color: "#f8fafc",
                  }}
                >
                  Школа № 14 им. А. С. Пушкина
                </div>
              </div>

              <div>
                <div style={{ fontSize: 12, fontWeight: 600, color: "#cbd5e1", marginBottom: 7 }}>Тип геозоны</div>
                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
                  <div
                    style={{
                      height: 38,
                      borderRadius: 9,
                      backgroundColor: "rgba(30, 58, 138, 0.35)",
                      border: "1.5px solid #3b82f6",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      gap: 7,
                      fontSize: 12,
                      fontWeight: 600,
                      color: "#e0f2fe",
                    }}
                  >
                    <Hexagon size={14} color="#60a5fa" />
                    <span>Контур территории (4/5-уг)</span>
                  </div>
                  <div
                    style={{
                      height: 38,
                      borderRadius: 9,
                      backgroundColor: "#061022",
                      border: "1px solid rgba(148, 163, 184, 0.2)",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      gap: 7,
                      fontSize: 12,
                      fontWeight: 500,
                      color: "#94a3b8",
                    }}
                  >
                    <Radio size={14} color="#64748b" />
                    <span>Круг по радиусу (100 м)</span>
                  </div>
                </div>
              </div>

              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
                <div>
                  <div style={{ display: "flex", alignItems: "center", gap: 5, fontSize: 11.5, fontWeight: 600, color: "#cbd5e1", marginBottom: 6 }}>
                    <MapPin size={12} color="#60a5fa" />
                    <span>Широта (latitude)</span>
                  </div>
                  <div
                    style={{
                      height: 38,
                      borderRadius: 9,
                      backgroundColor: "#061022",
                      border: "1px solid rgba(148, 163, 184, 0.2)",
                      padding: "0 12px",
                      display: "flex",
                      alignItems: "center",
                      fontSize: 13,
                      color: "#e2e8f0",
                    }}
                  >
                    41.3111
                  </div>
                </div>
                <div>
                  <div style={{ display: "flex", alignItems: "center", gap: 5, fontSize: 11.5, fontWeight: 600, color: "#cbd5e1", marginBottom: 6 }}>
                    <MapPin size={12} color="#60a5fa" />
                    <span>Долгота (longitude)</span>
                  </div>
                  <div
                    style={{
                      height: 38,
                      borderRadius: 9,
                      backgroundColor: "#061022",
                      border: "1px solid rgba(148, 163, 184, 0.2)",
                      padding: "0 12px",
                      display: "flex",
                      alignItems: "center",
                      fontSize: 13,
                      color: "#e2e8f0",
                    }}
                  >
                    69.2797
                  </div>
                </div>
              </div>

              <div
                style={{
                  height: 38,
                  borderRadius: 9,
                  backgroundColor: "#0f1c38",
                  border: "1px solid rgba(148, 163, 184, 0.22)",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  gap: 8,
                  fontSize: 12.5,
                  fontWeight: 600,
                  color: "#e2e8f0",
                }}
              >
                <Crosshair size={14} color="#60a5fa" />
                <span>Подставить текущие координаты браузера</span>
              </div>

              <div>
                <div style={{ fontSize: 12, fontWeight: 600, color: "#cbd5e1", marginBottom: 8 }}>
                  Масштаб заготовки 4/5-угольника: <span style={{ color: "#60a5fa" }}>100 м</span> от центра
                </div>
                <div
                  style={{
                    position: "relative",
                    height: 8,
                    borderRadius: 9999,
                    backgroundColor: "#1e293b",
                    display: "flex",
                    alignItems: "center",
                  }}
                >
                  <div style={{ width: "92%", height: 8, borderRadius: 9999, backgroundColor: "#3b82f6" }} />
                  <div
                    style={{
                      position: "absolute",
                      left: "90%",
                      width: 16,
                      height: 16,
                      borderRadius: "9999px",
                      backgroundColor: "#3b82f6",
                      border: "2.5px solid #ffffff",
                      boxShadow: "0 0 10px rgba(59, 130, 246, 0.7)",
                    }}
                  />
                </div>
              </div>

              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
                <div>
                  <div style={{ display: "flex", alignItems: "center", gap: 5, fontSize: 11.5, fontWeight: 600, color: "#cbd5e1", marginBottom: 6 }}>
                    <Clock size={12} color="#60a5fa" />
                    <span>Начало смены (порог «Опоздал»)</span>
                  </div>
                  <div
                    style={{
                      height: 38,
                      borderRadius: 9,
                      backgroundColor: "#061022",
                      border: "1px solid rgba(148, 163, 184, 0.2)",
                      padding: "0 12px",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "space-between",
                      fontSize: 13,
                      color: "#e2e8f0",
                    }}
                  >
                    <span>08:30</span>
                    <Clock size={14} color="#94a3b8" />
                  </div>
                </div>
                <div>
                  <div style={{ display: "flex", alignItems: "center", gap: 5, fontSize: 11.5, fontWeight: 600, color: "#cbd5e1", marginBottom: 6 }}>
                    <Globe size={12} color="#60a5fa" />
                    <span>Часовой пояс школы</span>
                  </div>
                  <div
                    style={{
                      height: 38,
                      borderRadius: 9,
                      backgroundColor: "#061022",
                      border: "1px solid rgba(148, 163, 184, 0.2)",
                      padding: "0 12px",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "space-between",
                      fontSize: 13,
                      color: "#e2e8f0",
                    }}
                  >
                    <span>Asia/Tashkent</span>
                    <span style={{ fontSize: 10, color: "#94a3b8" }}>▾</span>
                  </div>
                </div>
              </div>

              <div style={{ marginTop: "auto" }}>
                <div
                  style={{
                    display: "inline-flex",
                    alignItems: "center",
                    gap: 8,
                    padding: "10px 18px",
                    borderRadius: 9,
                    background: "linear-gradient(90deg, #1d4ed8, #2563eb)",
                    color: "#ffffff",
                    fontSize: 13,
                    fontWeight: 700,
                    boxShadow: "0 8px 20px rgba(37, 99, 235, 0.38)",
                  }}
                >
                  <Save size={14} color="#ffffff" />
                  <span>Сохранить настройки</span>
                </div>
              </div>
            </div>

            {/* Правая колонка: Спутниковая карта + 5-угольник */}
            <div
              style={{
                borderRadius: 14,
                backgroundColor: "#0b1428",
                border: "1px solid rgba(148, 163, 184, 0.14)",
                padding: "18px 20px",
                display: "flex",
                flexDirection: "column",
                gap: 12,
              }}
            >
              <div style={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between" }}>
                <div>
                  <div style={{ fontSize: 10.5, fontWeight: 700, letterSpacing: "0.08em", color: "#60a5fa" }}>
                    ИНТЕРАКТИВНАЯ КАРТА ТЕРРИТОРИИ
                  </div>
                  <div style={{ fontSize: 16, fontWeight: 700, color: "#f8fafc", marginTop: 3 }}>
                    Школа № 14 им. А. С. Пушкина
                  </div>
                </div>
                <span
                  style={{
                    padding: "5px 11px",
                    borderRadius: 9999,
                    backgroundColor: "rgba(6, 78, 59, 0.55)",
                    border: "1px solid rgba(52, 211, 153, 0.35)",
                    color: "#34d399",
                    fontSize: 11.5,
                    fontWeight: 700,
                  }}
                >
                  5 точек • ~23779 м²
                </span>
              </div>

              {/* Инструменты полигона */}
              <div
                style={{
                  padding: "8px",
                  borderRadius: 10,
                  backgroundColor: "#071021",
                  border: "1px solid rgba(148, 163, 184, 0.14)",
                  display: "flex",
                  alignItems: "center",
                  gap: 8,
                }}
              >
                <span
                  style={{
                    padding: "6px 10px",
                    borderRadius: 7,
                    backgroundColor: "#111d38",
                    border: "1px solid rgba(148, 163, 184, 0.18)",
                    color: "#cbd5e1",
                    fontSize: 11.5,
                    fontWeight: 600,
                    display: "inline-flex",
                    alignItems: "center",
                    gap: 5,
                  }}
                >
                  <Square size={12} color="#94a3b8" /> 4-угольник
                </span>
                <span
                  style={{
                    padding: "6px 10px",
                    borderRadius: 7,
                    backgroundColor: "rgba(37, 99, 235, 0.25)",
                    border: "1px solid #3b82f6",
                    color: "#ffffff",
                    fontSize: 11.5,
                    fontWeight: 600,
                    display: "inline-flex",
                    alignItems: "center",
                    gap: 5,
                  }}
                >
                  <Pentagon size={12} color="#60a5fa" /> 5-угольник
                </span>
                <span
                  style={{
                    padding: "6px 10px",
                    borderRadius: 7,
                    backgroundColor: "#111d38",
                    border: "1px solid rgba(148, 163, 184, 0.18)",
                    color: "#cbd5e1",
                    fontSize: 11.5,
                    fontWeight: 600,
                    display: "inline-flex",
                    alignItems: "center",
                    gap: 5,
                  }}
                >
                  <RotateCcw size={12} color="#94a3b8" /> Убрать точку
                </span>
                <span
                  style={{
                    marginLeft: "auto",
                    padding: "6px 10px",
                    borderRadius: 7,
                    backgroundColor: "rgba(127, 29, 29, 0.35)",
                    border: "1px solid rgba(248, 113, 113, 0.35)",
                    color: "#fca5a5",
                    fontSize: 11.5,
                    fontWeight: 600,
                    display: "inline-flex",
                    alignItems: "center",
                    gap: 5,
                  }}
                >
                  <Trash2 size={12} color="#f87171" /> Очистить
                </span>
              </div>

              {/* Слои карты */}
              <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                {[
                  { label: "Гибрид (Спутник)", active: true },
                  { label: "Спутник", active: false },
                  { label: "Схема улиц", active: false },
                  { label: "Тёмная", active: false },
                ].map((tab) => (
                  <span
                    key={tab.label}
                    style={{
                      padding: "5px 11px",
                      borderRadius: 7,
                      backgroundColor: tab.active ? "#2563eb" : "#111c34",
                      color: tab.active ? "#ffffff" : "#94a3b8",
                      fontSize: 11.5,
                      fontWeight: 600,
                    }}
                  >
                    {tab.label}
                  </span>
                ))}
              </div>

              <div style={{ fontSize: 11, color: "#64748b" }}>
                Клик по карте — добавить угол • перетащите точку для точной подгонки • 2×клик — удалить
              </div>

              {/* Чистая векторная спутниковая карта кампуса школы (SVG без битых тайлов) */}
              <div
                style={{
                  position: "relative",
                  flex: 1,
                  borderRadius: 12,
                  overflow: "hidden",
                  border: "1px solid rgba(59, 130, 246, 0.28)",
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
                    <linearGradient id="satLand" x1="0%" y1="0%" x2="100%" y2="100%">
                      <stop offset="0%" stopColor="#14231d" />
                      <stop offset="50%" stopColor="#172822" />
                      <stop offset="100%" stopColor="#0f1c1b" />
                    </linearGradient>
                    <linearGradient id="roofMain" x1="0%" y1="0%" x2="100%" y2="100%">
                      <stop offset="0%" stopColor="#475569" />
                      <stop offset="100%" stopColor="#334155" />
                    </linearGradient>
                    <radialGradient id="foliage" cx="50%" cy="50%" r="50%">
                      <stop offset="0%" stopColor="#264e34" />
                      <stop offset="100%" stopColor="#173322" />
                    </radialGradient>
                  </defs>

                  {/* Спутниковый ландшафт и кварталы */}
                  <rect width="500" height="290" fill="url(#satLand)" />
                  <path d="M0,78 L160,44 L360,22 L500,62 L500,96 L360,54 L160,76 L0,112 Z" fill="#1e293b" opacity="0.88" />
                  <path d="M58,0 L124,290 L152,290 L86,0 Z" fill="#1e293b" opacity="0.88" />
                  <path d="M352,0 L422,290 L450,290 L380,0 Z" fill="#1e293b" opacity="0.88" />
                  <path d="M0,256 L500,264 L500,290 L0,290 Z" fill="#1e293b" opacity="0.85" />

                  {/* Дорожная разметка */}
                  <path d="M0,95 L160,60 L360,38 L500,79" stroke="#475569" strokeWidth="1.5" strokeDasharray="8 6" fill="none" />
                  <path d="M72,0 L138,290" stroke="#475569" strokeWidth="1.5" strokeDasharray="8 6" fill="none" />
                  <path d="M366,0 L436,290" stroke="#475569" strokeWidth="1.5" strokeDasharray="8 6" fill="none" />

                  {/* Парк и деревья вокруг школы */}
                  {[
                    [190, 92, 18],
                    [220, 74, 15],
                    [295, 76, 17],
                    [320, 108, 16],
                    [168, 148, 15],
                    [318, 198, 17],
                    [202, 224, 15],
                    [275, 224, 14],
                    [42, 160, 22],
                    [465, 165, 20],
                  ].map(([cx, cy, r], i) => (
                    <circle key={i} cx={cx} cy={cy} r={r} fill="url(#foliage)" opacity="0.9" />
                  ))}

                  {/* Школьный двор и спортивная площадка */}
                  <rect x="195" y="95" width="108" height="132" rx="8" fill="#1f2d27" stroke="#2d443b" strokeWidth="1.5" />
                  <rect x="262" y="160" width="54" height="68" rx="4" fill="#1e4635" stroke="#34d399" strokeWidth="1" opacity="0.85" />
                  <line x1="289" y1="160" x2="289" y2="228" stroke="#6ee7b7" strokeWidth="1" opacity="0.6" />
                  <circle cx="289" cy="194" r="8" stroke="#6ee7b7" strokeWidth="1" fill="none" opacity="0.6" />

                  {/* Главное здание школы (П-образный корпус сверху) */}
                  <polygon points="205,112 292,112 292,138 268,138 268,128 228,128 228,162 205,162" fill="url(#roofMain)" stroke="#64748b" strokeWidth="1.2" />
                  <rect x="208" y="115" width="80" height="4" fill="#94a3b8" opacity="0.35" />

                  {/* Вспомогательные корпуса по соседству */}
                  <rect x="18" y="18" width="44" height="32" rx="3" fill="#334155" opacity="0.7" />
                  <rect x="415" y="18" width="55" height="34" rx="3" fill="#334155" opacity="0.7" />
                  <rect x="405" y="120" width="48" height="65" rx="3" fill="#334155" opacity="0.7" />

                  {/* Подписи улиц (Гибридный слой) */}
                  <text x="195" y="42" fill="#cbd5e1" fontSize="9.5" fontWeight="600" opacity="0.82" transform="rotate(-6 195 42)">
                    пр. Амира Темура
                  </text>
                  <text x="206" y="186" fill="#e2e8f0" fontSize="10" fontWeight="700" opacity="0.85">
                    Школа № 14
                  </text>

                  {/* 5-угольная геозона с плавной прорисовкой */}
                  <polygon
                    points={polyPointsStr}
                    fill="rgba(59, 130, 246, 0.22)"
                    stroke="#60a5fa"
                    strokeWidth="2.8"
                    strokeLinejoin="round"
                    strokeDasharray="760"
                    strokeDashoffset={760 * (1 - polyProgress)}
                  />

                  {/* Центральная точка GPS + радарная волна */}
                  <circle
                    cx="248"
                    cy="158"
                    r={6 + pulse * 24}
                    fill="none"
                    stroke="#34d399"
                    strokeWidth="1.5"
                    opacity={(1 - pulse) * 0.7}
                  />
                  <circle cx="248" cy="158" r="5" fill="#10b981" stroke="#ffffff" strokeWidth="1.8" />

                  {/* 5 вершин полигона (1..5) */}
                  {POLY_POINTS.map(([cx, cy], idx) => {
                    const nodeScale = Math.min(1, Math.max(0, polyProgress * 5 - idx * 0.65));
                    return (
                      <g key={idx} transform={`translate(${cx}, ${cy}) scale(${nodeScale})`}>
                        <circle r="11" fill="#1d4ed8" stroke="#ffffff" strokeWidth="2.2" />
                        <text
                          y="3.8"
                          textAnchor="middle"
                          fill="#ffffff"
                          fontSize="10.5"
                          fontWeight="800"
                        >
                          {idx + 1}
                        </text>
                      </g>
                    );
                  })}
                </svg>

                {/* Кнопки масштаба +/- */}
                <div
                  style={{
                    position: "absolute",
                    left: 12,
                    top: 12,
                    borderRadius: 8,
                    overflow: "hidden",
                    border: "1px solid rgba(148, 163, 184, 0.25)",
                    backgroundColor: "rgba(15, 23, 42, 0.88)",
                    display: "flex",
                    flexDirection: "column",
                  }}
                >
                  <div
                    style={{
                      width: 28,
                      height: 28,
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      fontSize: 16,
                      fontWeight: 700,
                      color: "#e2e8f0",
                      borderBottom: "1px solid rgba(148, 163, 184, 0.18)",
                    }}
                  >
                    +
                  </div>
                  <div
                    style={{
                      width: 28,
                      height: 28,
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      fontSize: 16,
                      fontWeight: 700,
                      color: "#e2e8f0",
                    }}
                  >
                    −
                  </div>
                </div>

                {/* Атрибуция Esri Satellite */}
                <div
                  style={{
                    position: "absolute",
                    right: 8,
                    bottom: 6,
                    padding: "2px 8px",
                    borderRadius: 5,
                    backgroundColor: "rgba(15, 23, 42, 0.78)",
                    color: "#cbd5e1",
                    fontSize: 9.5,
                    fontWeight: 500,
                  }}
                >
                  Esri World Imagery • Vector Geofence
                </div>
              </div>

              {/* Нижние кнопки */}
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
                <div
                  style={{
                    height: 36,
                    borderRadius: 9,
                    backgroundColor: "#0f1c38",
                    border: "1px solid rgba(148, 163, 184, 0.2)",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    gap: 6,
                    fontSize: 12,
                    fontWeight: 600,
                    color: "#cbd5e1",
                  }}
                >
                  <span>Открыть в Google Maps</span>
                  <ExternalLink size={12} color="#94a3b8" />
                </div>
                <div
                  style={{
                    height: 36,
                    borderRadius: 9,
                    backgroundColor: "#0f1c38",
                    border: "1px solid rgba(148, 163, 184, 0.2)",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    gap: 6,
                    fontSize: 12,
                    fontWeight: 600,
                    color: "#cbd5e1",
                  }}
                >
                  <span>Яндекс Карты (Спутник)</span>
                  <ExternalLink size={12} color="#94a3b8" />
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
