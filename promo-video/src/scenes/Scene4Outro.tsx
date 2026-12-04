import React from "react";
import { motion } from "framer-motion";
import { AbsoluteFill, interpolate, spring, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import { AnimatedCursor } from "../components/Cursor";
import { GlowBackdrop } from "../components/DeviceFrames";

/**
 * Сцена 4 (15–18с / локально 0–180f):
 * 0–42f   : Белый ударный кадр «Точность до метра.»
 * 42–84f  : Тёмный ударный кадр «Создано для современных школ.»
 * 84–180f : Финальный бренд-экран с эмблемой ClassCheck, заголовком и кнопкой ссылки с курсором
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
              color: "#0f172a",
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
            backgroundColor: "#020617",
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
              color: "#f8fafc",
              opacity: punch2,
              transform: `scale(${interpolate(punch2, [0, 1], [0.92, 1])})`,
            }}
          >
            Создано для <span style={{ color: "#3b82f6" }}>современных школ.</span>
          </motion.div>
        </AbsoluteFill>
      )}

      {/* 84–180f: Финал с логотипом ClassCheck */}
      {frame >= 84 && (
        <AbsoluteFill>
          <GlowBackdrop variant="dark" />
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
            {/* Логотип */}
            <motion.div
              style={{
                width: 96,
                height: 96,
                borderRadius: 24,
                background: "linear-gradient(135deg, #1e3a8a 0%, #2563eb 100%)",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                boxShadow: "0 0 60px rgba(37, 99, 235, 0.55), inset 0 1px 1px rgba(255,255,255,0.28)",
                transform: `scale(${interpolate(finalEnter, [0, 1], [0.78, 1])}) translateY(${interpolate(finalEnter, [0, 1], [24, 0])}px)`,
                marginBottom: 34,
              }}
            >
              <img src={staticFile("assets/icon.svg")} alt="ClassCheck" style={{ width: 54, height: 54 }} />
            </motion.div>

            <motion.div
              style={{
                fontSize: 86,
                fontWeight: 800,
                letterSpacing: "-0.035em",
                color: "#ffffff",
                lineHeight: 1.05,
                transform: `translateY(${interpolate(finalEnter, [0, 1], [22, 0])}px)`,
              }}
            >
              ClassCheck
            </motion.div>

            <motion.div
              style={{
                marginTop: 14,
                fontSize: 28,
                fontWeight: 500,
                color: "#94a3b8",
                transform: `translateY(${interpolate(finalEnter, [0, 1], [18, 0])}px)`,
              }}
            >
              Школьный Табель • iPhone PWA • Android APK • Панель завуча
            </motion.div>

            {/* Белая pill-кнопка CTA */}
            <motion.div
              style={{
                marginTop: 42,
                padding: "18px 36px",
                borderRadius: 9999,
                backgroundColor: "#ffffff",
                color: "#0f172a",
                fontSize: 22,
                fontWeight: 700,
                boxShadow: "0 20px 50px rgba(37, 99, 235, 0.35)",
                opacity: ctaSpring,
                transform: `scale(${interpolate(ctaSpring, [0, 1], [0.9, 1]) * ctaHoverClick})`,
              }}
            >
              classcheck-school.netlify.app →
            </motion.div>

            <div
              style={{
                position: "absolute",
                bottom: 52,
                fontSize: 13,
                fontWeight: 600,
                letterSpacing: "0.24em",
                color: "#64748b",
              }}
            >
              ACADEMIC NAVY EDITION • 1920×1080 • 60 FPS
            </div>
          </div>

          <AnimatedCursor
            waypoints={[
              { frame: 105, x: 1280, y: 920 },
              { frame: 138, x: 1030, y: 718 },
            ]}
            clickFrames={[143]}
          />
        </AbsoluteFill>
      )}
    </AbsoluteFill>
  );
};
