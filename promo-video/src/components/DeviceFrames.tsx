import React from "react";
import { interpolate, useCurrentFrame } from "remotion";

export const APP_URL = "phant0mcyber01-hud.github.io/ClassCheck";

export const GlowBackdrop: React.FC<{
  variant?: "dark" | "light" | "brand";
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
          background: "linear-gradient(160deg, #ffffff 0%, #EEF3FF 52%, #E7EEFE 100%)",
          overflow: "hidden",
        }}
      >
        <div
          style={{
            position: "absolute",
            width: 980,
            height: 640,
            right: -140 + driftX,
            top: -160 + driftY,
            borderRadius: "9999px",
            background:
              "radial-gradient(circle, rgba(42, 87, 236, 0.16) 0%, rgba(61, 110, 245, 0.08) 48%, transparent 74%)",
            filter: "blur(32px)",
          }}
        />
      </div>
    );
  }

  if (variant === "brand") {
    return (
      <div
        style={{
          position: "absolute",
          inset: 0,
          background: "linear-gradient(155deg, #1E42BD 0%, #2A57EC 46%, #0B194D 100%)",
          overflow: "hidden",
        }}
      >
        <div
          style={{
            position: "absolute",
            width: 1180,
            height: 760,
            left: 370 + driftX,
            top: -140 + driftY,
            borderRadius: "9999px",
            background:
              "radial-gradient(ellipse at center, rgba(147, 197, 253, 0.24) 0%, rgba(61, 110, 245, 0.14) 50%, transparent 74%)",
            filter: "blur(40px)",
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
        backgroundColor: "#040814",
        overflow: "hidden",
      }}
    >
      {/* Глубокая синяя аура «Я Здесь» (#2A57EC) */}
      <div
        style={{
          position: "absolute",
          width: 1300,
          height: 820,
          left: 310 + driftX,
          top: -180 + driftY,
          borderRadius: "9999px",
          background:
            "radial-gradient(ellipse at center, rgba(42, 87, 236, 0.36) 0%, rgba(30, 66, 189, 0.34) 45%, rgba(4, 8, 20, 0) 75%)",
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
            "radial-gradient(ellipse at center, rgba(61, 110, 245, 0.2) 0%, rgba(45, 91, 239, 0.14) 50%, transparent 75%)",
          filter: "blur(55px)",
        }}
      />
      <div
        style={{
          position: "absolute",
          inset: 0,
          backgroundImage: "radial-gradient(rgba(148, 163, 184, 0.14) 1px, transparent 1px)",
          backgroundSize: "28px 28px",
          opacity: 0.45,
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
}> = ({ children, width, theme = "light", url = APP_URL, style }) => {
  const isDark = theme === "dark";
  return (
    <div
      style={{
        width,
        borderRadius: 20,
        overflow: "hidden",
        border: isDark ? "1px solid rgba(148, 163, 184, 0.24)" : "1px solid rgba(16, 24, 48, 0.12)",
        backgroundColor: isDark ? "#070d1c" : "#ffffff",
        boxShadow: isDark
          ? "0 45px 110px -20px rgba(0, 0, 0, 0.75), 0 0 0 1px rgba(45, 91, 239, 0.22)"
          : "0 40px 95px -20px rgba(16, 35, 120, 0.34), 0 0 0 1px rgba(255, 255, 255, 0.14)",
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
          backgroundColor: isDark ? "#0e172c" : "#f5f7fb",
          borderBottom: isDark ? "1px solid rgba(148, 163, 184, 0.14)" : "1px solid #e6eaf2",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
          <span style={{ width: 11, height: 11, borderRadius: "9999px", backgroundColor: "#ff5f57" }} />
          <span style={{ width: 11, height: 11, borderRadius: "9999px", backgroundColor: "#febc2e" }} />
          <span style={{ width: 11, height: 11, borderRadius: "9999px", backgroundColor: "#28c840" }} />
        </div>
        <div
          style={{
            padding: "3px 20px",
            borderRadius: 8,
            fontSize: 12,
            fontWeight: 500,
            letterSpacing: "0.01em",
            color: isDark ? "#94a3b8" : "#5a606c",
            backgroundColor: isDark ? "rgba(30, 41, 59, 0.9)" : "#ffffff",
            border: isDark ? "1px solid rgba(148, 163, 184, 0.14)" : "1px solid #e2e6ef",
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
          "0 40px 85px -18px rgba(4, 8, 20, 0.6), inset 0 0 0 1.5px rgba(255, 255, 255, 0.18)",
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
              backgroundColor: "#040814",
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
              backgroundColor: "#040814",
              zIndex: 30,
              pointerEvents: "none",
            }}
          />
        )}
      </div>
    </div>
  );
};
