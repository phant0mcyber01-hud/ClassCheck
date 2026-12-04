import React from "react";
import {
  CalendarDays,
  CheckCircle2,
  ClipboardList,
  Clock,
  Fingerprint,
  KeyRound,
  LogIn,
  LogOut,
  MapPin,
  Menu,
  Moon,
  MoreHorizontal,
  RefreshCw,
  ShieldCheck,
  Smartphone,
  TrendingUp,
  XCircle,
} from "lucide-react";
import { ShieldCheckMarkSvg } from "./SharedSidebar";

export const MobileCheckinScreen: React.FC<{
  platform: "iphone" | "android";
  width: number;
  pulseFrame?: number;
}> = ({ platform, width, pulseFrame = 0 }) => {
  const scale = width / 390;
  const height = Math.round(width * (844 / 390));
  const gpsPulse = 0.85 + Math.sin(pulseFrame / 10) * 0.15;

  return (
    <div
      style={{
        width,
        height,
        overflow: "hidden",
        position: "relative",
        backgroundColor: "#f8fafc",
      }}
    >
      <div
        style={{
          width: 390,
          height: 844,
          transform: `scale(${scale})`,
          transformOrigin: "top left",
          backgroundColor: "#f8fafc",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          fontFamily: 'Inter, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif',
        }}
      >
        <div>
          {/* Верхний тёмный бар с безопасным отступом под Dynamic Island / вырез */}
          <div
            style={{
              backgroundColor: "#0a1a3a",
              padding: platform === "iphone" ? "36px 16px 12px" : "26px 16px 12px",
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              color: "#ffffff",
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
                }}
              >
                <ShieldCheckMarkSvg size={18} />
              </div>
              <div>
                <div style={{ fontSize: 15, fontWeight: 700, lineHeight: 1.2 }}>Школьный Табель</div>
                <div style={{ fontSize: 11.5, color: "#93c5fd", marginTop: 1 }}>Школа № 14 им. А. С. Пушкина</div>
              </div>
            </div>

            <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
              <div
                style={{
                  width: 34,
                  height: 34,
                  borderRadius: 9,
                  backgroundColor: "rgba(30, 58, 138, 0.55)",
                  border: "1px solid rgba(147, 197, 253, 0.25)",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                <Moon size={16} color="#e2e8f0" />
              </div>
              <div
                style={{
                  width: 34,
                  height: 34,
                  borderRadius: 9,
                  backgroundColor: "rgba(30, 58, 138, 0.55)",
                  border: "1px solid rgba(147, 197, 253, 0.25)",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                <Menu size={16} color="#e2e8f0" />
              </div>
            </div>
          </div>

          {/* Контент экрана отметки */}
          <div style={{ padding: "16px 16px 0", display: "flex", flexDirection: "column", gap: 12 }}>
            <div>
              <div style={{ fontSize: 22, fontWeight: 800, color: "#0f172a", letterSpacing: "-0.02em" }}>
                Отметка посещаемости
              </div>
              <div style={{ fontSize: 12.5, color: "#64748b", marginTop: 3 }}>
                Школа № 14 им. А. С. Пушкина • радиус геозоны 100 м
              </div>
            </div>

            <div>
              <div
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: 7,
                  padding: "8px 14px",
                  borderRadius: 10,
                  backgroundColor: "#ffffff",
                  border: "1px solid #cbd5e1",
                  fontSize: 13.5,
                  fontWeight: 600,
                  color: "#0f172a",
                }}
              >
                <RefreshCw size={14} color="#334155" />
                <span>Обновить GPS</span>
              </div>
            </div>

            {/* Карточка биометрии устройства */}
            <div
              style={{
                borderRadius: 14,
                backgroundColor: "#eff6ff",
                border: "1px solid #bfdbfe",
                padding: "12px 13px",
              }}
            >
              <div style={{ display: "flex", alignItems: "flex-start", gap: 11 }}>
                <div
                  style={{
                    width: 36,
                    height: 36,
                    borderRadius: 10,
                    backgroundColor: "#2563eb",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    flexShrink: 0,
                  }}
                >
                  <Smartphone size={18} color="#ffffff" />
                </div>
                <div>
                  <div style={{ fontSize: 13.5, fontWeight: 700, color: "#0f172a", lineHeight: 1.3 }}>
                    {platform === "iphone"
                      ? "iPhone (iOS) • Face ID / Touch ID / Код-пароль"
                      : "Android • Отпечаток / Лицо / Пароль"}
                  </div>
                  <div style={{ fontSize: 12, color: "#475569", marginTop: 2, lineHeight: 1.35 }}>
                    Ключ устройства сохранён — быстрое подтверждение при отметке
                  </div>
                </div>
              </div>

              <div style={{ display: "grid", gridTemplateColumns: "1.1fr 0.9fr", gap: 8, marginTop: 10 }}>
                <div
                  style={{
                    borderRadius: 9,
                    backgroundColor: "#ffffff",
                    border: "1px solid #93c5fd",
                    padding: "7px 10px",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    gap: 6,
                    fontSize: 11.5,
                    fontWeight: 600,
                    color: "#1d4ed8",
                    textAlign: "center",
                  }}
                >
                  <KeyRound size={13} color="#2563eb" style={{ flexShrink: 0 }} />
                  <span>Проверить Face ID / Отпечаток</span>
                </div>
                <div
                  style={{
                    borderRadius: 9,
                    backgroundColor: "#ffffff",
                    border: "1px solid #cbd5e1",
                    padding: "7px 10px",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    gap: 5,
                    fontSize: 11.5,
                    fontWeight: 600,
                    color: "#334155",
                  }}
                >
                  <XCircle size={13} color="#64748b" style={{ flexShrink: 0 }} />
                  <span>Отвязать</span>
                </div>
              </div>
            </div>

            {/* Изумрудная карточка статуса геозоны */}
            <div
              style={{
                borderRadius: 14,
                backgroundColor: "#ecfdf5",
                border: "1.5px solid #6ee7b7",
                padding: "13px",
                display: "flex",
                alignItems: "flex-start",
                gap: 11,
              }}
            >
              <div
                style={{
                  width: 34,
                  height: 34,
                  borderRadius: "9999px",
                  backgroundColor: "#059669",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  flexShrink: 0,
                  transform: `scale(${gpsPulse})`,
                  boxShadow: "0 0 12px rgba(5, 150, 105, 0.35)",
                }}
              >
                <CheckCircle2 size={18} color="#ffffff" />
              </div>
              <div>
                <div style={{ fontSize: 14, fontWeight: 700, color: "#064e3b", lineHeight: 1.3 }}>
                  Вы находитесь в школе (дистанция 17 м)
                </div>
                <div
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: 5,
                    fontSize: 11.5,
                    color: "#475569",
                    marginTop: 4,
                  }}
                >
                  <MapPin size={12} color="#64748b" />
                  <span>Точность GPS: ±8 м (допустимый радиус: 100 м)</span>
                </div>
              </div>
            </div>

            {/* Состояние на сегодня */}
            <div
              style={{
                borderRadius: 12,
                backgroundColor: "#ffffff",
                border: "1px solid #e2e8f0",
                padding: "11px 14px",
              }}
            >
              <div style={{ display: "flex", alignItems: "center", gap: 6, fontSize: 13.5, fontWeight: 700, color: "#0f172a" }}>
                <Clock size={14} color="#2563eb" />
                <span>Состояние на сегодня</span>
              </div>
              <div style={{ fontSize: 12.5, color: "#64748b", marginTop: 4 }}>
                Отметок за сегодня пока нет.
              </div>
            </div>

            {/* Кнопки прихода и ухода */}
            <div
              style={{
                height: 48,
                borderRadius: 12,
                background: "linear-gradient(90deg, #1d4ed8 0%, #1e40af 100%)",
                boxShadow: "0 10px 22px rgba(30, 64, 175, 0.3)",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                gap: 8,
                color: "#ffffff",
                fontSize: 16,
                fontWeight: 700,
              }}
            >
              <LogIn size={18} color="#ffffff" />
              <span>Пришел на работу</span>
            </div>

            <div
              style={{
                height: 44,
                borderRadius: 12,
                backgroundColor: "#ffffff",
                border: "1px solid #cbd5e1",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                gap: 8,
                color: "#94a3b8",
                fontSize: 15,
                fontWeight: 600,
              }}
            >
              <LogOut size={16} color="#94a3b8" />
              <span>Ушел с работы</span>
            </div>

            {/* Сноска безопасности */}
            <div
              style={{
                borderRadius: 12,
                backgroundColor: "#f1f5f9",
                padding: "10px 12px",
                display: "flex",
                alignItems: "flex-start",
                gap: 8,
                fontSize: 11,
                lineHeight: 1.38,
                color: "#475569",
              }}
            >
              <div style={{ display: "flex", gap: 3, marginTop: 2, flexShrink: 0 }}>
                <Fingerprint size={14} color="#2563eb" />
                <ShieldCheck size={14} color="#2563eb" />
              </div>
              <span>
                Подтверждение через <b>Face ID / Touch ID / отпечаток</b> (WebAuthn) без передачи биометрии на сервер.
              </span>
            </div>
          </div>
        </div>

        {/* Нижняя панель навигации */}
        <div
          style={{
            height: 64,
            backgroundColor: "#ffffff",
            borderTop: "1px solid #e2e8f0",
            display: "grid",
            gridTemplateColumns: "repeat(5, 1fr)",
            alignItems: "center",
            padding: "0 6px 6px",
          }}
        >
          {[
            { label: "Монитор", Icon: TrendingUp, active: false },
            { label: "Табель", Icon: CalendarDays, active: false },
            { label: "Журнал", Icon: ClipboardList, active: false },
            { label: "Отметка", Icon: Fingerprint, active: true },
            { label: "Ещё", Icon: MoreHorizontal, active: false },
          ].map(({ label, Icon, active }) => (
            <div
              key={label}
              style={{
                display: "flex",
                flexDirection: "column",
                alignItems: "center",
                gap: 3,
                color: active ? "#2563eb" : "#64748b",
                fontSize: 10.5,
                fontWeight: active ? 700 : 500,
              }}
            >
              <div
                style={{
                  width: 34,
                  height: 28,
                  borderRadius: 9999,
                  backgroundColor: active ? "#dbeafe" : "transparent",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                <Icon size={17} color={active ? "#2563eb" : "#64748b"} />
              </div>
              <span>{label}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
