import React from "react";
import { motion } from "framer-motion";
import { CheckCircle2, MapPin, ShieldCheck } from "lucide-react";
import { AbsoluteFill, Easing, interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion";
import { AnimatedCursor } from "../components/Cursor";
import { APP_URL, GlowBackdrop, MacWindow } from "../components/DeviceFrames";
import { GeofenceMapScreen } from "../components/screens/GeofenceMapScreen";
import { PresenceDashboardScreen } from "../components/screens/PresenceDashboardScreen";

/**
 * Акт 4 (17.0–23.7с / глобально 1020–1420f / локально 0–400f):
 * 0–195f   : Панель «Сегодня в школе» + наезд + клик по «Отметить вручную» (локально 120f = глоб 1140)
 * 195–400f : Настройки школы и филиалов на спутниковой карте Esri с прорисовкой контура
 */
export const Scene4AdminAndBranches: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const enterOpacity = interpolate(frame, [0, 14], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  // --- Подсцена 4A: Панель «Сегодня» (0..195f) ---
  const tiltIn = interpolate(frame, [0, 32], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: Easing.bezier(0.22, 1, 0.36, 1),
  });
  const zoomToBtn = interpolate(frame, [66, 114], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: Easing.bezier(0.22, 1, 0.36, 1),
  });

  const tiltDeg = interpolate(tiltIn, [0, 1], [10, 0]);
  const baseScale = interpolate(tiltIn, [0, 1], [0.9, 1]);
  const macroScale = interpolate(zoomToBtn, [0, 1], [1, 1.62]);
  const macroX = interpolate(zoomToBtn, [0, 1], [0, -355]);
  const macroY = interpolate(zoomToBtn, [0, 1], [0, 210]);

  const toastSpring = spring({
    frame: Math.max(0, frame - 124),
    fps,
    config: { damping: 14, stiffness: 150 },
  });

  const dashFadeOut = interpolate(frame, [182, 198], [1, 0], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  // --- Подсцена 4B: Настройки филиалов и спутниковая карта (192..400f) ---
  const mapEnter = spring({
    frame: Math.max(0, frame - 192),
    fps,
    config: { damping: 18, stiffness: 95 },
  });
  const mapZoom = interpolate(frame, [224, 290], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: Easing.bezier(0.22, 1, 0.36, 1),
  });
  const mapCamScale = interpolate(mapZoom, [0, 1], [1.0, 1.28]);
  const mapCamX = interpolate(mapZoom, [0, 1], [0, -165]);
  const mapCamY = interpolate(mapZoom, [0, 1], [0, 20]);

  const mapBadgeSpring = spring({
    frame: Math.max(0, frame - 242),
    fps,
    config: { damping: 15, stiffness: 130 },
  });
  const polyProgress = spring({
    frame: Math.max(0, frame - 198),
    fps,
    config: { damping: 20, stiffness: 60 },
  });

  const sceneExit = interpolate(frame, [384, 400], [1, 0], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  return (
    <AbsoluteFill style={{ opacity: enterOpacity * sceneExit }}>
      <GlowBackdrop variant="dark" />

      {/* ПОДСЦЕНА 4A: Панель «Сегодня» */}
      {frame < 200 && (
        <AbsoluteFill style={{ opacity: dashFadeOut }}>
          <div
            style={{
              position: "relative",
              width: "100%",
              height: "100%",
              transform: `perspective(1600px) rotateX(${tiltDeg}deg) scale(${baseScale * macroScale}) translate3d(${macroX}px, ${macroY}px, 0)`,
              transformOrigin: "center center",
            }}
          >
            <div
              style={{
                position: "absolute",
                top: 44,
                left: "50%",
                transform: "translateX(-50%)",
                display: "flex",
                alignItems: "center",
                gap: 10,
                padding: "7px 18px",
                borderRadius: 9999,
                backgroundColor: "rgba(42, 87, 236, 0.24)",
                border: "1px solid rgba(96, 165, 250, 0.4)",
                color: "#E2E8F0",
                fontSize: 14,
                fontWeight: 600,
                letterSpacing: "0.05em",
                opacity: 1 - zoomToBtn,
              }}
            >
              <span style={{ width: 8, height: 8, borderRadius: "9999px", backgroundColor: "#7CF0A8" }} />
              ПАНЕЛЬ АДМИНИСТРАТОРА • ПОСЕЩАЕМОСТЬ В РЕАЛЬНОМ ВРЕМЕНИ
            </div>

            <motion.div style={{ position: "absolute", left: 300, top: 108 }}>
              <MacWindow width={1320} theme="light" url={`${APP_URL}/presence`}>
                <PresenceDashboardScreen
                  clicked={frame >= 121}
                  clickPulse={toastSpring}
                  radarFrame={frame}
                />

                {frame >= 123 && (
                  <motion.div
                    style={{
                      position: "absolute",
                      right: 32,
                      top: 148,
                      zIndex: 40,
                      padding: "14px 20px",
                      borderRadius: 16,
                      backgroundColor: "#0B1428",
                      border: "2px solid #1F9D5B",
                      boxShadow: "0 22px 50px rgba(4, 8, 20, 0.55)",
                      display: "flex",
                      alignItems: "center",
                      gap: 11,
                      color: "#ffffff",
                      opacity: toastSpring,
                      transform: `translateY(${interpolate(toastSpring, [0, 1], [-12, 0])}px) scale(${interpolate(toastSpring, [0, 1], [0.92, 1])})`,
                    }}
                  >
                    <CheckCircle2 size={21} color="#7CF0A8" style={{ flexShrink: 0 }} />
                    <div style={{ lineHeight: 1.35 }}>
                      <div style={{ fontSize: 13.5, fontWeight: 700, whiteSpace: "nowrap" }}>
                        Приход зафиксирован · Волкова Ольга
                      </div>
                      <div style={{ fontSize: 11.5, color: "#A7F3D0", whiteSpace: "nowrap" }}>
                        08:09 • Основной корпус • Аудит сохранён
                      </div>
                    </div>
                  </motion.div>
                )}
              </MacWindow>
            </motion.div>

            {/* Курсор кликает на локальном 120f (глобально 1140) */}
            <AnimatedCursor
              waypoints={[
                { frame: 76, x: 1140, y: 440 },
                { frame: 114, x: 1500, y: 258 },
              ]}
              clickFrames={[120]}
              inverseScale={1 / (baseScale * macroScale)}
              fadeOutAt={172}
            />
          </div>
        </AbsoluteFill>
      )}

      {/* ПОДСЦЕНА 4B: Филиалы и спутниковая карта */}
      {frame >= 190 && (
        <AbsoluteFill style={{ opacity: mapEnter }}>
          <div
            style={{
              position: "relative",
              width: "100%",
              height: "100%",
              transform: `scale(${mapCamScale}) translate3d(${mapCamX}px, ${mapCamY}px, 0)`,
              transformOrigin: "center center",
            }}
          >
            <motion.div
              style={{
                position: "absolute",
                left: 300,
                top: 108,
                transform: `translateY(${interpolate(mapEnter, [0, 1], [55, 0])}px)`,
              }}
            >
              <MacWindow width={1320} theme="light" url={`${APP_URL}/settings`}>
                <GeofenceMapScreen polyProgress={polyProgress} radarFrame={frame} />
              </MacWindow>
            </motion.div>
          </div>

          <motion.div
            style={{
              position: "absolute",
              right: 48,
              bottom: 44,
              padding: "16px 22px",
              borderRadius: 20,
              background: "rgba(255, 255, 255, 0.97)",
              border: "1px solid #DDE1E8",
              boxShadow: "0 24px 55px rgba(16, 35, 120, 0.35)",
              display: "flex",
              alignItems: "center",
              gap: 14,
              color: "#111318",
              opacity: mapBadgeSpring,
              transform: `scale(${interpolate(mapBadgeSpring, [0, 1], [0.88, 1])}) translateY(${interpolate(mapBadgeSpring, [0, 1], [16, 0])}px)`,
            }}
          >
            <span
              style={{
                width: 44,
                height: 44,
                borderRadius: 13,
                background: "linear-gradient(135deg, #2A57EC, #1E42BD)",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                flexShrink: 0,
              }}
            >
              <MapPin size={22} color="#ffffff" />
            </span>
            <div>
              <div style={{ fontSize: 16.5, fontWeight: 700, display: "flex", alignItems: "center", gap: 6 }}>
                Несколько филиалов на карте <ShieldCheck size={17} color="#1F9D5B" />
              </div>
              <div style={{ fontSize: 13, color: "#5A606C", marginTop: 3 }}>
                Основной корпус + Филиалы №2..N • Авто-поиск ближайшей зоны
              </div>
            </div>
          </motion.div>
        </AbsoluteFill>
      )}
    </AbsoluteFill>
  );
};
