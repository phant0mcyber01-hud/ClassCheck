import React from "react";
import { interpolate, useCurrentFrame } from "remotion";

export const GlowBackdrop: React.FC<{
  variant?: "dark" | "light";
}> = ({ variant = "dark" }) => {
  const frame = useCurrentFrame();
  const driftX = interpolate(frame, [0, 360], [-60, 60], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const driftY = interpolate(frame, [0, 360], [-30, 30], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  if (variant === "light") {
    return (
      <div
        style={{
          position: "absolute",
          inset: 0,
          background: "linear-gradient(145deg, #f8fafc 0%, #eff6ff 55%, #f1f5f9 100%)",
          overflow: "hidden",
        }}
      >
        <div
          style={{
            position: "absolute",
            width: 960,
            height: 620,
            right: -120 + driftX,
            top: -140 + driftY,
            borderRadius: "9999px",
            background:
              "radial-gradient(circle, rgba(37, 99, 235, 0.14) 0%, rgba(56, 189, 248, 0.08) 45%, transparent 72%)",
            filter: "blur(30px)",
          }}
        />
      </div>
    );
  }

  return (
    <div
      style={{
        position: "absolute",
        inset: 0,
        backgroundColor: "#020617",
        overflow: "hidden",
      }}
    >
      {/* Глубокая академическая синяя аура как в референсе */}
      <div
        style={{
          position: "absolute",
          width: 1300,
          height: 820,
          left: 310 + driftX,
          top: -180 + driftY,
          borderRadius: "9999px",
          background:
            "radial-gradient(ellipse at center, rgba(37, 99, 235, 0.34) 0%, rgba(15, 37, 71, 0.42) 45%, rgba(2, 6, 23, 0) 75%)",
          filter: "blur(45px)",
        }}
      />
      <div
        style={{
          position: "absolute",
          width: 920,
          height: 540,
          right: -140 - driftX * 0.7,
          bottom: -140,
          borderRadius: "9999px",
          background:
            "radial-gradient(ellipse at center, rgba(56, 189, 248, 0.16) 0%, rgba(29, 78, 216, 0.14) 50%, transparent 75%)",
          filter: "blur(55px)",
        }}
      />
      {/* Деликатная сетка точек */}
      <div
        style={{
          position: "absolute",
          inset: 0,
          backgroundImage: "radial-gradient(rgba(148, 163, 184, 0.14) 1px, transparent 1px)",
          backgroundSize: "28px 28px",
          opacity: 0.55,
        }}
      />
    </div>
  );
};

export const MacWindow: React.FC<{
  children: React.ReactNode;
  width: number;
  theme?: "dark" | "light";
  url?: string;
  style?: React.CSSProperties;
}> = ({ children, width, theme = "dark", url = "classcheck-school.netlify.app", style }) => {
  const isDark = theme === "dark";
  return (
    <div
      style={{
        width,
        borderRadius: 18,
        overflow: "hidden",
        border: isDark ? "1px solid rgba(148, 163, 184, 0.24)" : "1px solid rgba(15, 23, 42, 0.12)",
        backgroundColor: isDark ? "#0b1120" : "#ffffff",
        boxShadow: isDark
          ? "0 45px 110px -20px rgba(0, 0, 0, 0.75), 0 0 0 1px rgba(59, 130, 246, 0.18)"
          : "0 40px 90px -20px rgba(15, 23, 42, 0.28), 0 0 0 1px rgba(15, 23, 42, 0.05)",
        ...style,
      }}
    >
      {/* Верхняя панель macOS */}
      <div
        style={{
          height: 36,
          padding: "0 16px",
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          backgroundColor: isDark ? "#0f172a" : "#f1f5f9",
          borderBottom: isDark ? "1px solid rgba(148, 163, 184, 0.14)" : "1px solid rgba(15, 23, 42, 0.08)",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
          <span style={{ width: 11, height: 11, borderRadius: "9999px", backgroundColor: "#ff5f57" }} />
          <span style={{ width: 11, height: 11, borderRadius: "9999px", backgroundColor: "#febc2e" }} />
          <span style={{ width: 11, height: 11, borderRadius: "9999px", backgroundColor: "#28c840" }} />
        </div>
        <div
          style={{
            padding: "3px 22px",
            borderRadius: 8,
            fontSize: 12,
            fontWeight: 500,
            letterSpacing: "0.01em",
            color: isDark ? "#94a3b8" : "#475569",
            backgroundColor: isDark ? "rgba(30, 41, 59, 0.9)" : "rgba(255, 255, 255, 0.85)",
            border: isDark ? "1px solid rgba(148, 163, 184, 0.14)" : "1px solid rgba(15, 23, 42, 0.08)",
          }}
        >
          {url}
        </div>
        <div style={{ width: 48 }} />
      </div>
      <div style={{ position: "relative", lineHeight: 1.4 }}>{children}</div>
    </div>
  );
};

export const PhoneFrame: React.FC<{
  src?: string;
  alt?: string;
  width?: number;
  variant?: "iphone" | "android";
  style?: React.CSSProperties;
  children?: React.ReactNode;
}> = ({ src, alt = "", width = 330, variant = "iphone", style, children }) => {
  const height = Math.round(width * (844 / 390));
  const bezel = Math.max(8, Math.round(width * 0.032));
  const outerRadius = Math.round(width * 0.14);
  const innerRadius = Math.max(18, outerRadius - bezel);

  return (
    <div
      style={{
        width: width + bezel * 2,
        height: height + bezel * 2,
        padding: bezel,
        borderRadius: outerRadius,
        background: "linear-gradient(145deg, #1e293b 0%, #090d16 55%, #334155 100%)",
        boxShadow:
          "0 40px 85px -18px rgba(2, 6, 23, 0.55), inset 0 0 0 1.5px rgba(255, 255, 255, 0.18)",
        position: "relative",
        boxSizing: "border-box",
        ...style,
      }}
    >
      <div
        style={{
          width: "100%",
          height: "100%",
          borderRadius: innerRadius,
          overflow: "hidden",
          position: "relative",
          backgroundColor: "#ffffff",
        }}
      >
        {children ? (
          <div style={{ position: "relative", width: "100%", height: "100%", overflow: "hidden" }}>
            {children}
          </div>
        ) : src ? (
          <img
            src={src}
            alt={alt}
            style={{
              width: "100%",
              height: "100%",
              objectFit: "cover",
              objectPosition: "top center",
              display: "block",
            }}
          />
        ) : null}
        {variant === "iphone" ? (
          <div
            style={{
              position: "absolute",
              top: 9,
              left: "50%",
              transform: "translateX(-50%)",
              width: Math.round(width * 0.27),
              height: Math.round(width * 0.068),
              borderRadius: 9999,
              backgroundColor: "#020617",
              boxShadow: "0 1px 4px rgba(0, 0, 0, 0.35)",
              zIndex: 30,
              pointerEvents: "none",
            }}
          />
        ) : (
          <div
            style={{
              position: "absolute",
              top: 10,
              left: "50%",
              transform: "translateX(-50%)",
              width: 11,
              height: 11,
              borderRadius: "9999px",
              backgroundColor: "#020617",
              zIndex: 30,
              pointerEvents: "none",
            }}
          />
        )}
      </div>
    </div>
  );
};
