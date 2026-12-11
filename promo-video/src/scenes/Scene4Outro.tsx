import React from "react";
import { motion } from "framer-motion";
import { AbsoluteFill, interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion";
import { AnimatedCursor } from "../components/Cursor";
import { APP_URL, GlowBackdrop } from "../components/DeviceFrames";
import { YaZdesLogo } from "../components/screens/SharedSidebar";

/**
 * Сцена 4 (15–18с / локально 0–180f):
 * 0–42f   : Белый ударный кадр «Точность до метра.»
 * 42–84f  : Тёмный ударный кадр «Порядок в каждой школе.»
 * 84–180f : Финальный бренд-экран «Я Здесь» с логотипом, фичами и CTA-кнопкой
 */
export const Scene4Outro: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const punch1 = spring({ frame, fps, config: { damping: 16, stiffness: 140 } });
  const punch2 = spring({ frame: Math.max(0, frame - 42), fps, config: { damping: 16, stiffness: 140 } });

  const finalEnter = spring({ frame: Math.max(0, frame - 84), fps, config: { damping: 15, stiffness: 110 } });
  const ctaSpring = spring({ frame: Math.max(0, frame - 98), fps, config: { damping: 14, stiffness: 130 } });

  const ctaHoverClick = interpolate(frame, [142, 148, 175], [1, 0.94, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  return (
    <AbsoluteFill>
      {/* 0–42f: Белый экран */}
      {frame < 42 && (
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

      {/* 42–84f: Тёмный экран */}
      {frame >= 42 && frame < 84 && (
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

      {/* 84–180f: Финал с логотипом «Я Здесь» */}
      {frame >= 84 && (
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
              <YaZdesLogo size={108} />
            </motion.div>

            <motion.div
              style={{
                fontSize: 92,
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
              Камера + Лицо • Филиалы на карте • Отчёты завучу и Excel
            </motion.div>

            {/* Белая pill-кнопка CTA */}
            <motion.div
              style={{
                marginTop: 42,
                padding: "18px 36px",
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
              АИС «Я ЗДЕСЬ» • 1920×1080 • 60 FPS
            </div>
          </div>

          <AnimatedCursor
            waypoints={[
              { frame: 105, x: 1280, y: 920 },
              { frame: 138, x: 1030, y: 726 },
            ]}
            clickFrames={[143]}
          />
        </AbsoluteFill>
      )}
    </AbsoluteFill>
  );
};
