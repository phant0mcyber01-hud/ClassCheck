import React from "react";
import { Eye, KeyRound, Lock, LogIn, Mail, Moon } from "lucide-react";
import { ShieldCheckMarkSvg } from "./SharedSidebar";

export const LoginScreen: React.FC<{
  clickGlow?: number;
  pressed?: boolean;
}> = ({ clickGlow = 0, pressed = false }) => {
  return (
    <div
      style={{
        width: 1180,
        height: 737.5,
        position: "relative",
        overflow: "hidden",
        backgroundColor: "#f8fafc",
        backgroundImage: "radial-gradient(rgba(148, 163, 184, 0.25) 1px, transparent 1px)",
        backgroundSize: "18px 18px",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        fontFamily: 'Inter, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif',
      }}
    >
      {/* Мягкое голубое свечение за карточкой входа */}
      <div
        style={{
          position: "absolute",
          top: -70,
          left: "50%",
          transform: "translateX(-50%)",
          width: 580,
          height: 360,
          borderRadius: "9999px",
          background: "radial-gradient(circle, rgba(56, 189, 248, 0.28) 0%, rgba(37, 99, 235, 0.14) 45%, transparent 72%)",
          filter: "blur(24px)",
        }}
      />

      {/* Кнопка темы в правом верхнем углу */}
      <div
        style={{
          position: "absolute",
          top: 18,
          right: 18,
          width: 34,
          height: 34,
          borderRadius: "9999px",
          backgroundColor: "#ffffff",
          border: "1px solid #e2e8f0",
          boxShadow: "0 4px 12px rgba(15, 23, 42, 0.08)",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        <Moon size={15} color="#334155" />
      </div>

      {/* Карточка авторизации */}
      <div
        style={{
          position: "relative",
          width: 416,
          backgroundColor: "#ffffff",
          borderRadius: 18,
          padding: "32px 32px 26px",
          boxSizing: "border-box",
          border: "1px solid rgba(226, 232, 240, 0.95)",
          borderTop: "3px solid #2563eb",
          boxShadow: "0 28px 65px rgba(15, 23, 42, 0.12), 0 4px 16px rgba(37, 99, 235, 0.08)",
        }}
      >
        <div style={{ display: "flex", flexDirection: "column", alignItems: "center", textAlign: "center" }}>
          <div
            style={{
              width: 44,
              height: 44,
              borderRadius: 12,
              background: "linear-gradient(135deg, #1e3a8a 0%, #2563eb 100%)",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              boxShadow: "0 8px 20px rgba(30, 58, 138, 0.28)",
              marginBottom: 14,
            }}
          >
            <ShieldCheckMarkSvg size={22} />
          </div>

          <div style={{ fontSize: 22, fontWeight: 800, color: "#0f172a", letterSpacing: "-0.02em", lineHeight: 1.25 }}>
            Школьный Табель
          </div>
          <div style={{ fontSize: 13, color: "#64748b", marginTop: 4, lineHeight: 1.35, marginBottom: 24 }}>
            Автоматизированная система учёта рабочего времени
          </div>
        </div>

        {/* Email */}
        <div style={{ marginBottom: 14 }}>
          <div style={{ fontSize: 13, fontWeight: 600, color: "#1e293b", marginBottom: 6 }}>Email</div>
          <div
            style={{
              height: 42,
              borderRadius: 10,
              border: "1px solid #cbd5e1",
              backgroundColor: "#ffffff",
              padding: "0 12px",
              display: "flex",
              alignItems: "center",
              gap: 10,
              color: "#0f172a",
              fontSize: 13.5,
              fontWeight: 500,
            }}
          >
            <Mail size={16} color="#94a3b8" />
            <span>zavuch@school14.local</span>
          </div>
        </div>

        {/* Пароль */}
        <div style={{ marginBottom: 20 }}>
          <div style={{ fontSize: 13, fontWeight: 600, color: "#1e293b", marginBottom: 6 }}>Пароль</div>
          <div
            style={{
              height: 42,
              borderRadius: 10,
              border: "1px solid #cbd5e1",
              backgroundColor: "#ffffff",
              padding: "0 12px",
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              color: "#0f172a",
            }}
          >
            <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
              <Lock size={16} color="#94a3b8" />
              <span style={{ fontSize: 15, letterSpacing: "0.14em", fontWeight: 700, color: "#1e293b" }}>
                ••••••••••••••
              </span>
            </div>
            <Eye size={16} color="#94a3b8" />
          </div>
        </div>

        {/* Кнопка «Войти в панель» с живой анимацией нажатия */}
        <div
          style={{
            height: 44,
            borderRadius: 10,
            background:
              clickGlow > 0.2
                ? "linear-gradient(90deg, #1d4ed8 0%, #2563eb 55%, #38bdf8 100%)"
                : "linear-gradient(90deg, #0f3a96 0%, #1d4ed8 100%)",
            color: "#ffffff",
            fontSize: 14,
            fontWeight: 700,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            gap: 8,
            boxShadow:
              clickGlow > 0
                ? `0 0 ${26 * clickGlow}px rgba(37, 99, 235, ${0.85 * clickGlow}), 0 8px 20px rgba(30, 58, 138, 0.35)`
                : "0 8px 20px rgba(30, 58, 138, 0.28)",
            transform: pressed ? "scale(0.97)" : "scale(1)",
          }}
        >
          <LogIn size={16} color="#ffffff" />
          <span>Войти в панель</span>
        </div>

        {/* Подсказка про Face ID / автозаполнение */}
        <div
          style={{
            marginTop: 18,
            paddingTop: 14,
            borderTop: "1px solid #f1f5f9",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            gap: 8,
            textAlign: "center",
            fontSize: 11.5,
            lineHeight: 1.4,
            color: "#64748b",
          }}
        >
          <KeyRound size={15} color="#2563eb" style={{ flexShrink: 0 }} />
          <span>Автозаполнение Face ID / Touch ID (iPhone) и менеджера паролей (Android)</span>
        </div>
      </div>
    </div>
  );
};
