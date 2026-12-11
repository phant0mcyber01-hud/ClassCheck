import React from "react";
import {
  ArrowLeft,
  CalendarDays,
  Camera,
  Check,
  CheckCircle2,
  HelpCircle,
  Home,
  ScanFace,
  ShieldCheck,
  User,
} from "lucide-react";

export type MobileScreenVariant = "home" | "face-scan" | "success";

export const MobileCheckinScreen: React.FC<{
  platform: "iphone" | "android";
  width: number;
  pulseFrame?: number;
  variant?: MobileScreenVariant;
}> = ({ platform, width, pulseFrame = 0, variant = "home" }) => {
  const scale = width / 390;
  const height = Math.round(width * (844 / 390));
  const gpsPulse = 0.88 + Math.sin(pulseFrame / 10) * 0.12;
  const scanPct = Math.min(100, Math.round(((pulseFrame % 90) / 70) * 100));

  return (
    <div
      style={{
        width,
        height,
        overflow: "hidden",
        position: "relative",
        backgroundColor: "#ffffff",
      }}
    >
      <div
        style={{
          width: 390,
          height: 844,
          transform: `scale(${scale})`,
          transformOrigin: "top left",
          position: "relative",
          fontFamily: '"Onest", "Segoe UI", -apple-system, BlinkMacSystemFont, Roboto, sans-serif',
        }}
      >
        {variant === "home" && (
          <div
            style={{
              width: "100%",
              height: "100%",
              background:
                "linear-gradient(180deg, #2A57EC 0px, #3D6EF5 490px, #6C91F8 540px, #AFC3FB 585px, #E6EDFE 625px, #FFFFFF 660px)",
              padding: platform === "iphone" ? "54px 18px 20px" : "42px 18px 20px",
              boxSizing: "border-box",
              display: "flex",
              flexDirection: "column",
              justifyContent: "space-between",
            }}
          >
            <div>
              {/* Header Row */}
              <div style={{ display: "flex", alignItems: "center", gap: 11 }}>
                <div
                  style={{
                    width: 48,
                    height: 48,
                    borderRadius: "9999px",
                    border: "2px solid rgba(255,255,255,0.65)",
                    backgroundColor: "rgba(255,255,255,0.2)",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    color: "#ffffff",
                    fontSize: 16,
                    fontWeight: 700,
                  }}
                >
                  ДК
                </div>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ fontSize: 14, color: "#DCE5FF" }}>Доброе утро</div>
                  <div style={{ fontSize: 16.5, fontWeight: 700, color: "#ffffff", marginTop: 1 }}>
                    Дилноза Каримова
                  </div>
                </div>
                <div
                  style={{
                    width: 44,
                    height: 44,
                    borderRadius: "9999px",
                    backgroundColor: "rgba(255,255,255,0.2)",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                  }}
                >
                  <HelpCircle size={20} color="#ffffff" />
                </div>
              </div>

              {/* 202px Map Card */}
              <div
                style={{
                  position: "relative",
                  marginTop: 18,
                  height: 198,
                  borderRadius: 22,
                  border: "3px solid rgba(255,255,255,0.92)",
                  backgroundColor: "#E9EFF8",
                  overflow: "hidden",
                  boxShadow: "0 12px 30px rgba(16, 35, 120, 0.22)",
                }}
              >
                <div
                  style={{
                    position: "absolute",
                    inset: 0,
                    backgroundImage:
                      "linear-gradient(#DDE5F1 1px, transparent 1px), linear-gradient(90deg, #DDE5F1 1px, transparent 1px)",
                    backgroundSize: "22px 22px",
                  }}
                />
                {/* Улицы */}
                <div
                  style={{
                    position: "absolute",
                    left: -30,
                    right: -30,
                    top: 82,
                    height: 12,
                    backgroundColor: "rgba(255,255,255,0.95)",
                    transform: "rotate(-8deg)",
                  }}
                />
                <div
                  style={{
                    position: "absolute",
                    top: -20,
                    bottom: -20,
                    left: "64%",
                    width: 10,
                    backgroundColor: "rgba(255,255,255,0.95)",
                    transform: "rotate(12deg)",
                  }}
                />
                <div
                  style={{
                    position: "absolute",
                    left: "25%",
                    top: 0,
                    width: 44,
                    height: 42,
                    borderRadius: 4,
                    backgroundColor: "#CFE3D3",
                  }}
                />

                {/* Контур зоны школы */}
                <div
                  style={{
                    position: "absolute",
                    left: "50%",
                    top: 46,
                    transform: "translateX(-50%)",
                    width: 108,
                    height: 108,
                    borderRadius: "9999px",
                    border: "2px dashed #2D5BEF",
                    backgroundColor: "rgba(45, 91, 239, 0.14)",
                  }}
                />
                <div
                  style={{
                    position: "absolute",
                    left: "50%",
                    top: 86,
                    transform: "translateX(-50%)",
                    width: 38,
                    height: 28,
                    borderRadius: 6,
                    backgroundColor: "#111318",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                  }}
                >
                  <Home size={15} color="#ffffff" />
                </div>

                {/* Точка учителя */}
                <div
                  style={{
                    position: "absolute",
                    left: "57%",
                    top: 70,
                    width: 14,
                    height: 14,
                    borderRadius: "9999px",
                    border: "3px solid #ffffff",
                    backgroundColor: "#2D5BEF",
                    transform: `scale(${gpsPulse})`,
                    boxShadow: "0 2px 8px rgba(45, 91, 239, 0.55)",
                  }}
                />
                <span
                  style={{
                    position: "absolute",
                    left: "63%",
                    top: 60,
                    padding: "2px 8px",
                    borderRadius: 8,
                    backgroundColor: "#ffffff",
                    fontSize: 12.5,
                    fontWeight: 700,
                    color: "#111318",
                    boxShadow: "0 2px 8px rgba(16, 35, 120, 0.15)",
                  }}
                >
                  38 м до ворот
                </span>

                {/* Верхний левый бейдж GPS */}
                <div
                  style={{
                    position: "absolute",
                    left: 10,
                    top: 10,
                    display: "inline-flex",
                    alignItems: "center",
                    gap: 6,
                    padding: "4px 8px",
                    borderRadius: 8,
                    backgroundColor: "#111318",
                    color: "#ffffff",
                    fontSize: 11,
                    fontWeight: 700,
                    fontFamily: '"JetBrains Mono", monospace',
                  }}
                >
                  <span style={{ width: 6, height: 6, borderRadius: "9999px", backgroundColor: "#7CF0A8" }} />
                  GPS ±6 м
                </div>

                {/* Координаты */}
                <div
                  style={{
                    position: "absolute",
                    left: 10,
                    bottom: 8,
                    padding: "2px 7px",
                    borderRadius: 6,
                    backgroundColor: "rgba(255,255,255,0.92)",
                    fontSize: 10,
                    fontWeight: 600,
                    color: "#3A3F4B",
                    fontFamily: '"JetBrains Mono", monospace',
                  }}
                >
                  41.3111° с.ш. · 69.2797° в.д.
                </div>

                <div
                  style={{
                    position: "absolute",
                    right: 10,
                    bottom: 8,
                    padding: "2px 7px",
                    borderRadius: 6,
                    backgroundColor: "rgba(255,255,255,0.88)",
                    fontSize: 11.5,
                    fontWeight: 700,
                    color: "#2D5BEF",
                  }}
                >
                  Филиал №2 · контур
                </div>
              </div>

              {/* Дата + Белые крупные часы + Статус */}
              <div style={{ marginTop: 22, textAlign: "center" }}>
                <div style={{ fontSize: 16.5, color: "#DCE5FF", fontWeight: 500 }}>Пятница, 11 декабря</div>
                <div
                  style={{
                    fontSize: 60,
                    fontWeight: 700,
                    lineHeight: 1,
                    letterSpacing: "-0.04em",
                    color: "#ffffff",
                    marginTop: 4,
                    fontVariantNumeric: "tabular-nums",
                  }}
                >
                  07:58
                </div>
                <div
                  style={{
                    marginTop: 12,
                    display: "inline-flex",
                    alignItems: "center",
                    gap: 8,
                    height: 36,
                    padding: "0 16px",
                    borderRadius: 9999,
                    backgroundColor: "rgba(255,255,255,0.22)",
                    color: "#ffffff",
                    fontSize: 14.5,
                    fontWeight: 600,
                  }}
                >
                  <span
                    style={{
                      width: 10,
                      height: 10,
                      borderRadius: "9999px",
                      backgroundColor: "#7CF0A8",
                      boxShadow: "0 0 0 4px rgba(124,240,168,0.28)",
                    }}
                  />
                  Вы в филиале · Корпус Б
                </div>
              </div>
            </div>

            {/* Нижний блок действий на белом фоне */}
            <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 11 }}>
              <div
                style={{
                  width: "100%",
                  height: 68,
                  borderRadius: 24,
                  backgroundColor: "#2D5BEF",
                  boxShadow: "0 12px 28px rgba(45, 91, 239, 0.36)",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  gap: 10,
                  color: "#ffffff",
                  fontSize: 20,
                  fontWeight: 600,
                }}
              >
                <ScanFace size={24} color="#ffffff" />
                <span>Отметить приход</span>
              </div>

              <div style={{ fontSize: 15, color: "#5A606C" }}>Можно отметиться до 08:10</div>
              <div style={{ fontSize: 15, fontWeight: 600, color: "#2D5BEF" }}>
                Не смогу прийти или опоздаю
              </div>

              {/* Нижняя панель из 3 табов (Главная · История · Профиль) */}
              <div
                style={{
                  marginTop: 4,
                  width: "100%",
                  height: 70,
                  borderRadius: 24,
                  backgroundColor: "#ffffff",
                  boxShadow: "0 8px 28px rgba(17, 19, 24, 0.14)",
                  border: "1px solid #EEF0F4",
                  display: "grid",
                  gridTemplateColumns: "repeat(3, 1fr)",
                  padding: 6,
                  boxSizing: "border-box",
                  gap: 6,
                }}
              >
                {[
                  { label: "Главная", Icon: Home, active: true },
                  { label: "История", Icon: CalendarDays, active: false },
                  { label: "Профиль", Icon: User, active: false },
                ].map(({ label, Icon, active }) => (
                  <div
                    key={label}
                    style={{
                      borderRadius: 18,
                      backgroundColor: active ? "#F1F2F5" : "transparent",
                      display: "flex",
                      flexDirection: "column",
                      alignItems: "center",
                      justifyContent: "center",
                      gap: 3,
                      color: active ? "#111318" : "#5A606C",
                      fontSize: 12.5,
                      fontWeight: active ? 600 : 500,
                    }}
                  >
                    <Icon size={20} color={active ? "#111318" : "#5A606C"} />
                    <span>{label}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {variant === "face-scan" && (
          <div
            style={{
              width: "100%",
              height: "100%",
              background: "linear-gradient(180deg, #2A57EC 0%, #3D6EF5 24%, #ffffff 42%)",
              padding: "52px 20px 24px",
              boxSizing: "border-box",
              display: "flex",
              flexDirection: "column",
              justifyContent: "space-between",
            }}
          >
            <div>
              {/* Header */}
              <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
                <div
                  style={{
                    width: 42,
                    height: 42,
                    borderRadius: "9999px",
                    backgroundColor: "rgba(255,255,255,0.22)",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                  }}
                >
                  <ArrowLeft size={19} color="#ffffff" />
                </div>
                <div>
                  <div style={{ fontSize: 19, fontWeight: 700, color: "#ffffff" }}>Посмотрите в камеру</div>
                  <div style={{ fontSize: 12.5, color: "#DCE5FF" }}>Держите телефон прямо перед лицом</div>
                </div>
              </div>

              {/* Camera Viewfinder */}
              <div
                style={{
                  position: "relative",
                  marginTop: 24,
                  height: 430,
                  borderRadius: 28,
                  background: "radial-gradient(circle at 50% 42%, #1E293B 0%, #0F172A 60%, #080C17 100%)",
                  overflow: "hidden",
                  boxShadow: "0 20px 44px rgba(16, 35, 120, 0.28)",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                {/* Силуэт лица + 68 точек распознавания */}
                <svg width="210" height="260" viewBox="0 0 210 260" fill="none">
                  <circle cx="105" cy="96" r="46" fill="#334155" opacity="0.65" />
                  <path d="M40 236C40 194 69 166 105 166C141 166 170 194 170 236" fill="#334155" opacity="0.55" />
                  {/* Векторная сетка лица */}
                  <ellipse cx="105" cy="100" rx="34" ry="44" stroke="#60A5FA" strokeWidth="1.3" strokeDasharray="4 4" opacity="0.8" />
                  <circle cx="91" cy="92" r="2.6" fill="#34D399" />
                  <circle cx="119" cy="92" r="2.6" fill="#34D399" />
                  <path d="M105 94V108" stroke="#60A5FA" strokeWidth="1.6" strokeLinecap="round" />
                  <path d="M94 118C98 123 112 123 116 118" stroke="#34D399" strokeWidth="2.2" strokeLinecap="round" />
                </svg>

                {/* Овал распознавания (#1F9D5B) */}
                <div
                  style={{
                    position: "absolute",
                    width: 214,
                    height: 282,
                    borderRadius: "50%",
                    border: "3.5px solid #1F9D5B",
                    boxShadow: "0 0 0 9999px rgba(17, 19, 24, 0.42)",
                    transform: `scale(${0.99 + Math.sin(pulseFrame / 9) * 0.015})`,
                  }}
                />

                {/* Нижняя пилюля статуса */}
                <div
                  style={{
                    position: "absolute",
                    bottom: 18,
                    left: 16,
                    right: 16,
                    display: "flex",
                    flexDirection: "column",
                    alignItems: "center",
                    gap: 8,
                  }}
                >
                  <div
                    style={{
                      display: "inline-flex",
                      alignItems: "center",
                      gap: 7,
                      padding: "8px 14px",
                      borderRadius: 9999,
                      backgroundColor: "rgba(17, 19, 24, 0.86)",
                      color: "#ffffff",
                      fontSize: 13.5,
                      fontWeight: 600,
                    }}
                  >
                    <CheckCircle2 size={16} color="#34D399" />
                    <span>Лицо найдено (2/2) · 98%</span>
                  </div>
                  <div
                    style={{
                      width: 146,
                      height: 6,
                      borderRadius: 9999,
                      backgroundColor: "rgba(255,255,255,0.24)",
                      overflow: "hidden",
                    }}
                  >
                    <div
                      style={{
                        width: `${Math.max(45, scanPct)}%`,
                        height: "100%",
                        borderRadius: 9999,
                        backgroundColor: "#1F9D5B",
                      }}
                    />
                  </div>
                </div>
              </div>

              {/* 3-шаговый прогресс-бар */}
              <div
                style={{
                  marginTop: 22,
                  display: "grid",
                  gridTemplateColumns: "repeat(3, 1fr)",
                  gap: 10,
                }}
              >
                <div style={{ textAlign: "center" }}>
                  <div style={{ height: 6, borderRadius: 9999, backgroundColor: "#1F9D5B" }} />
                  <div
                    style={{
                      marginTop: 6,
                      fontSize: 13,
                      fontWeight: 600,
                      color: "#14532D",
                      display: "inline-flex",
                      alignItems: "center",
                      gap: 4,
                    }}
                  >
                    <Check size={13} color="#14532D" />
                    Камера
                  </div>
                </div>
                <div style={{ textAlign: "center" }}>
                  <div style={{ height: 6, borderRadius: 9999, backgroundColor: "#2D5BEF" }} />
                  <div style={{ marginTop: 6, fontSize: 13, fontWeight: 600, color: "#2D5BEF" }}>Лицо</div>
                </div>
                <div style={{ textAlign: "center" }}>
                  <div style={{ height: 6, borderRadius: 9999, backgroundColor: "#E4E7EE" }} />
                  <div style={{ marginTop: 6, fontSize: 13, fontWeight: 500, color: "#5A606C" }}>Готово</div>
                </div>
              </div>
            </div>

            <div style={{ textAlign: "center", fontSize: 14, fontWeight: 600, color: "#2D5BEF" }}>
              <span style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
                <Camera size={15} color="#2D5BEF" />
                <span>2 живых кадра • защита от фото</span>
              </span>
            </div>
          </div>
        )}

        {variant === "success" && (
          <div
            style={{
              width: "100%",
              height: "100%",
              background:
                "linear-gradient(180deg, #2A57EC 0px, #3D6EF5 460px, #AFC3FB 580px, #FFFFFF 670px)",
              padding: "68px 20px 28px",
              boxSizing: "border-box",
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              justifyContent: "space-between",
              textAlign: "center",
            }}
          >
            <div style={{ width: "100%", display: "flex", flexDirection: "column", alignItems: "center" }}>
              <div
                style={{
                  width: 96,
                  height: 96,
                  borderRadius: "9999px",
                  backgroundColor: "#ffffff",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  boxShadow: "0 16px 36px rgba(16, 35, 120, 0.22)",
                }}
              >
                <Check size={48} color="#1F9D5B" strokeWidth={3} />
              </div>

              <div style={{ fontSize: 28, fontWeight: 700, color: "#ffffff", marginTop: 22 }}>Приход отмечен</div>
              <div
                style={{
                  fontSize: 68,
                  fontWeight: 700,
                  lineHeight: 1,
                  letterSpacing: "-0.04em",
                  color: "#ffffff",
                  marginTop: 8,
                  fontVariantNumeric: "tabular-nums",
                }}
              >
                07:58
              </div>

              <div
                style={{
                  marginTop: 18,
                  display: "inline-flex",
                  alignItems: "center",
                  gap: 8,
                  height: 36,
                  padding: "0 16px",
                  borderRadius: 9999,
                  backgroundColor: "rgba(255,255,255,0.22)",
                  color: "#ffffff",
                  fontSize: 14.5,
                  fontWeight: 600,
                }}
              >
                <span
                  style={{
                    width: 10,
                    height: 10,
                    borderRadius: "9999px",
                    backgroundColor: "#7CF0A8",
                    boxShadow: "0 0 0 4px rgba(124,240,168,0.28)",
                  }}
                />
                Вовремя · за 12 мин до начала
              </div>

              {/* Сводка отметки */}
              <div
                style={{
                  marginTop: 34,
                  width: "100%",
                  borderRadius: 22,
                  backgroundColor: "#ffffff",
                  border: "1px solid #EEF0F4",
                  boxShadow: "0 16px 36px rgba(16, 24, 48, 0.12)",
                  padding: "6px 18px",
                  boxSizing: "border-box",
                  textAlign: "left",
                }}
              >
                <div
                  style={{
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "space-between",
                    padding: "13px 0",
                    borderBottom: "1px solid #EEF0F4",
                    fontSize: 14.5,
                  }}
                >
                  <span style={{ color: "#5A606C" }}>Место</span>
                  <span style={{ fontWeight: 700, color: "#111318" }}>Корпус Б (14 м)</span>
                </div>
                <div
                  style={{
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "space-between",
                    padding: "13px 0",
                    fontSize: 14.5,
                  }}
                >
                  <span style={{ color: "#5A606C" }}>Лицо</span>
                  <span
                    style={{
                      display: "inline-flex",
                      alignItems: "center",
                      gap: 5,
                      fontWeight: 700,
                      color: "#14532D",
                    }}
                  >
                    <ShieldCheck size={16} color="#1F9D5B" />
                    Подтверждено (98%)
                  </span>
                </div>
              </div>
            </div>

            <div style={{ width: "100%" }}>
              <div
                style={{
                  width: "100%",
                  height: 62,
                  borderRadius: 22,
                  backgroundColor: "#2D5BEF",
                  boxShadow: "0 10px 26px rgba(45, 91, 239, 0.34)",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  color: "#ffffff",
                  fontSize: 18.5,
                  fontWeight: 600,
                }}
              >
                Готово
              </div>
              <div style={{ marginTop: 10, fontSize: 13, color: "#5A606C" }}>
                Возврат на главную через 5 сек…
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
