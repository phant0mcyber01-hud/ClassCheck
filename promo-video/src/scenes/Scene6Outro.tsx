import React from "react";
import { motion } from "framer-motion";
import { AbsoluteFill, interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion";
import { AnimatedCursor } from "../components/Cursor";
import { APP_URL, GlowBackdrop } from "../components/DeviceFrames";
import { YaZdesLogo } from "../components/screens/SharedSidebar";

/**
 * Акт 6 (30.0–34.0с / глобально 1800–2040f / локально 0–240f):
 * 0–55f    : Белый ударный кадр «Точность до метра.»
 * 55–110f  : Тёмный ударный кадр «Порядок в каждой школе.»
 * 110–240f : Финальный бренд-экран «Я Здесь» с логотипом и кликом на CTA (локально 185f = глоб 1985)
 */
export const Scene6Outro: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const punch1 = spring({ frame, fps, config: { damping: 16, stiffness: 140 } });
  const punch2 = spring({ frame: Math.max(0, frame - 55), fps, config: { damping: 16, stiffness: 140 } });

  const finalEnter = spring({ frame: Math.max(0, frame - 110), fps, config: { damping: 15, stiffness: 110 } });
  const ctaSpring = spring({ frame: Math.max(0, frame - 128), fps, config: { damping: 14, stiffness: 130 } });

  const ctaHoverClick = interpolate(frame, [184, 190, 225], [1, 0.94, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  return (
    <AbsoluteFill>
      {/* 0–55f: Белый ударный экран */}
      {frame < 55 && (
        <AbsoluteFill
          style={{
            backgroundColor: "#ffffff",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <motion.div
            style={{
              fontSize: 88,
              fontWeight: 800,
              letterSpacing: "-0.035em",
              color: "#111318",
              opacity: punch1,
              transform: `scale(${interpolate(punch1, [0, 1], [0.92, 1])})`,
            }}
          >
            Точность до метра.
          </motion.div>
        </AbsoluteFill>
      )}

      {/* 55–110f: Тёмный ударный экран */}
      {frame >= 55 && frame < 110 && (
        <AbsoluteFill
          style={{
            backgroundColor: "#040814",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <motion.div
            style={{
              fontSize: 82,
              fontWeight: 800,
              letterSpacing: "-0.035em",
              color: "#ffffff",
              opacity: punch2,
              transform: `scale(${interpolate(punch2, [0, 1], [0.92, 1])})`,
            }}
          >
            Порядок в <span style={{ color: "#3D6EF5" }}>каждой школе.</span>
          </motion.div>
        </AbsoluteFill>
      )}

      {/* 110–240f: Бренд-экран «Я Здесь» */}
      {frame >= 110 && (
        <AbsoluteFill>
          <GlowBackdrop variant="brand" />
          <div
            style={{
              position: "relative",
              width: "100%",
              height: "100%",
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              justifyContent: "center",
              textAlign: "center",
              opacity: finalEnter,
            }}
          >
            <motion.div
              style={{
                transform: `scale(${interpolate(finalEnter, [0, 1], [0.78, 1])}) translateY(${interpolate(finalEnter, [0, 1], [24, 0])}px)`,
                marginBottom: 30,
              }}
            >
              <YaZdesLogo size={112} />
            </motion.div>

            <motion.div
              style={{
                fontSize: 94,
                fontWeight: 800,
                letterSpacing: "-0.035em",
                color: "#ffffff",
                lineHeight: 1.05,
                transform: `translateY(${interpolate(finalEnter, [0, 1], [22, 0])}px)`,
              }}
            >
              Я Здесь
            </motion.div>

            <motion.div
              style={{
                marginTop: 16,
                fontSize: 27,
                fontWeight: 500,
                color: "#DCE5FF",
                transform: `translateY(${interpolate(finalEnter, [0, 1], [18, 0])}px)`,
              }}
            >
              Камера 128-D • Филиалы школы • Роли RBAC • Отчёты Excel и PDF
            </motion.div>

            <motion.div
              style={{
                marginTop: 42,
                padding: "18px 38px",
                borderRadius: 9999,
                backgroundColor: "#ffffff",
                color: "#111318",
                fontSize: 21,
                fontWeight: 700,
                boxShadow: "0 20px 55px rgba(4, 8, 20, 0.35)",
                opacity: ctaSpring,
                transform: `scale(${interpolate(ctaSpring, [0, 1], [0.9, 1]) * ctaHoverClick})`,
              }}
            >
              {APP_URL} →
            </motion.div>

            <div
              style={{
                position: "absolute",
                bottom: 48,
                fontSize: 13,
                fontWeight: 600,
                letterSpacing: "0.24em",
                color: "rgba(220, 229, 255, 0.72)",
              }}
            >
              АИС «Я ЗДЕСЬ» • 1920×1080 • 60 FPS • 34 СЕКУНДЫ
            </div>
          </div>

          <AnimatedCursor
            waypoints={[
              { frame: 140, x: 1280, y: 920 },
              { frame: 179, x: 1020, y: 726 },
            ]}
            clickFrames={[185]}
          />
        </AbsoluteFill>
      )}
    </AbsoluteFill>
  );
};
