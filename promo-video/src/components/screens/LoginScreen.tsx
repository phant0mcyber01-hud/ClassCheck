import React from "react";
import { Eye, KeyRound, Lock, LogIn, Mail, Moon } from "lucide-react";
import { YaZdesLogo } from "./SharedSidebar";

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
        background:
          "linear-gradient(180deg, #2A57EC 0px, #3D6EF5 260px, #9DB6FA 365px, #EAF0FE 440px, #FFFFFF 520px)",
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "center",
        fontFamily: '"Onest", "Segoe UI", -apple-system, BlinkMacSystemFont, Roboto, sans-serif',
      }}
    >
      {/* Кнопка темы в правом верхнем углу (как в новом LoginPage.tsx) */}
      <div
        style={{
          position: "absolute",
          top: 20,
          right: 22,
          width: 42,
          height: 42,
          borderRadius: "9999px",
          backgroundColor: "rgba(255, 255, 255, 0.2)",
          border: "1px solid rgba(255, 255, 255, 0.28)",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        <Moon size={16} color="#ffffff" />
      </div>

      {/* Логотип и название над карточкой */}
      <div style={{ textAlign: "center", marginBottom: 22 }}>
        <div style={{ display: "inline-flex", alignItems: "center", gap: 13 }}>
          <YaZdesLogo size={46} />
          <span
            style={{
              fontSize: 30,
              fontWeight: 700,
              letterSpacing: "-0.02em",
              color: "#ffffff",
            }}
          >
            Я Здесь
          </span>
        </div>
        <div style={{ fontSize: 15, color: "#DCE5FF", marginTop: 8, fontWeight: 500 }}>
          Учёт посещаемости учителей школы
        </div>
      </div>

      {/* Карточка авторизации ClassGate (28px, мягкая тень) */}
      <div
        style={{
          position: "relative",
          width: 420,
          backgroundColor: "#ffffff",
          borderRadius: 24,
          padding: "28px 28px 24px",
          boxSizing: "border-box",
          border: "1px solid #EEF0F4",
          boxShadow: "0 20px 55px rgba(16, 35, 120, 0.16)",
        }}
      >
        <div style={{ marginBottom: 20 }}>
          <div style={{ fontSize: 22, fontWeight: 700, color: "#111318", letterSpacing: "-0.02em" }}>
            Вход в систему
          </div>
          <div style={{ fontSize: 13.5, color: "#5A606C", marginTop: 4, lineHeight: 1.4 }}>
            Введите корпоративную почту и пароль, выданные администратором школы
          </div>
        </div>

        {/* Email */}
        <div style={{ marginBottom: 14 }}>
          <div style={{ fontSize: 13.5, fontWeight: 600, color: "#111318", marginBottom: 6 }}>Email</div>
          <div
            style={{
              height: 46,
              borderRadius: 14,
              border: "1px solid #DDE1E8",
              backgroundColor: "#ffffff",
              padding: "0 14px",
              display: "flex",
              alignItems: "center",
              gap: 10,
              color: "#111318",
              fontSize: 14,
              fontWeight: 500,
            }}
          >
            <Mail size={16} color="#5A606C" />
            <span>dev.admin@school.local</span>
          </div>
        </div>

        {/* Пароль */}
        <div style={{ marginBottom: 18 }}>
          <div style={{ fontSize: 13.5, fontWeight: 600, color: "#111318", marginBottom: 6 }}>Пароль</div>
          <div
            style={{
              height: 46,
              borderRadius: 14,
              border: "1px solid #DDE1E8",
              backgroundColor: "#ffffff",
              padding: "0 14px",
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
            }}
          >
            <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
              <Lock size={16} color="#5A606C" />
              <span style={{ fontSize: 16, letterSpacing: "0.14em", fontWeight: 700, color: "#111318" }}>
                ••••••••••••
              </span>
            </div>
            <Eye size={16} color="#5A606C" />
          </div>
        </div>

        {/* Кнопка «Войти» с живой анимацией нажатия */}
        <div
          style={{
            height: 52,
            borderRadius: 18,
            background: clickGlow > 0.2 ? "#1E44C8" : "#2D5BEF",
            color: "#ffffff",
            fontSize: 16.5,
            fontWeight: 600,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            gap: 8,
            boxShadow:
              clickGlow > 0
                ? `0 0 ${26 * clickGlow}px rgba(45, 91, 239, ${0.8 * clickGlow}), 0 10px 24px rgba(45, 91, 239, 0.35)`
                : "0 10px 24px rgba(45, 91, 239, 0.28)",
            transform: pressed ? "scale(0.97)" : "scale(1)",
          }}
        >
          <LogIn size={18} color="#ffffff" />
          <span>Войти</span>
        </div>

        {/* Подсказка */}
        <div
          style={{
            marginTop: 18,
            paddingTop: 14,
            borderTop: "1px solid #EEF0F4",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            gap: 8,
            fontSize: 12.5,
            color: "#5A606C",
          }}
        >
          <KeyRound size={15} color="#2D5BEF" style={{ flexShrink: 0 }} />
          <span>Камера + GPS · работает на iPhone, Android и ПК</span>
        </div>
      </div>
    </div>
  );
};
