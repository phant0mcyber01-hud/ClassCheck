import React from "react";
import { motion } from "framer-motion";
import { CheckCircle2, MapPin, ShieldCheck } from "lucide-react";
import { AbsoluteFill, interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion";
import { AnimatedCursor } from "../components/Cursor";
import { APP_URL, GlowBackdrop, MacWindow } from "../components/DeviceFrames";
import { GeofenceMapScreen } from "../components/screens/GeofenceMapScreen";
import { PresenceDashboardScreen } from "../components/screens/PresenceDashboardScreen";

/**
 * Сцена 2 (4–10с / локально 0–360f):
 * 0–225f  : Обновлённый экран «Сегодня» (градиент + белые карточки + филиалы) + зум и клик по «Отметить вручную»
 * 225–360f: Настройки школы и добавление филиалов на спутниковой карте Esri с 5-угольной геозоной
 */
export const Scene2Dashboard: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const enterOpacity = interpolate(frame, [0, 14], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  // --- Подсцена 2A: Панель «Сегодня» + зум + клик (0..225f) ---
  const tiltIn = spring({ frame, fps, config: { damping: 18, stiffness: 95 } });
  const zoomToBtn = spring({
    frame: Math.max(0, frame - 92),
    fps,
    config: { damping: 20, stiffness: 68, mass: 1.15 },
  });

  const tiltDeg = interpolate(tiltIn, [0, 1], [8, 0]);
  const baseScale = interpolate(tiltIn, [0, 1], [0.9, 1]);
  const macroScale = interpolate(zoomToBtn, [0, 1], [1, 1.62]);
  const macroX = interpolate(zoomToBtn, [0, 1], [0, -355]);
  const macroY = interpolate(zoomToBtn, [0, 1], [0, 210]);

  const toastSpring = spring({
    frame: Math.max(0, frame - 156),
    fps,
    config: { damping: 14, stiffness: 150 },
  });

  const dashFadeOut = interpolate(frame, [212, 228], [1, 0], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  // --- Подсцена 2B: Настройки филиалов и спутниковая карта (222..360f) ---
  const mapEnter = spring({
    frame: Math.max(0, frame - 222),
    fps,
    config: { damping: 18, stiffness: 95 },
  });
  const mapZoom = spring({
    frame: Math.max(0, frame - 248),
    fps,
    config: { damping: 22, stiffness: 65, mass: 1.1 },
  });
  const mapCamScale = interpolate(mapZoom, [0, 1], [1.0, 1.28]);
  const mapCamX = interpolate(mapZoom, [0, 1], [0, -165]);
  const mapCamY = interpolate(mapZoom, [0, 1], [0, 20]);

  const mapBadgeSpring = spring({
    frame: Math.max(0, frame - 266),
    fps,
    config: { damping: 15, stiffness: 130 },
  });
  const polyProgress = spring({
    frame: Math.max(0, frame - 226),
    fps,
    config: { damping: 20, stiffness: 65 },
  });

  const sceneExit = interpolate(frame, [346, 360], [1, 0], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  return (
    <AbsoluteFill style={{ opacity: enterOpacity * sceneExit }}>
      <GlowBackdrop variant="dark" />

      {/* ПОДСЦЕНА 2A: Панель «Сегодня» + клик + уведомление */}
      {frame < 232 && (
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
              СЕГОДНЯ В ШКОЛЕ • ОБНОВЛЕНИЕ REALTIME
            </div>

            <motion.div style={{ position: "absolute", left: 300, top: 108 }}>
              <MacWindow width={1320} theme="light" url={`${APP_URL}/presence`}>
                <PresenceDashboardScreen
                  clicked={frame >= 153}
                  clickPulse={toastSpring}
                  radarFrame={frame}
                />

                {/* Изумрудная карточка-подтверждение */}
                {frame >= 155 && (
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

            {/* Курсор внутри камеры -> кликает по «Отметить вручную» */}
            <AnimatedCursor
              waypoints={[
                { frame: 105, x: 1140, y: 440 },
                { frame: 146, x: 1500, y: 258 },
              ]}
              clickFrames={[152]}
              inverseScale={1 / (baseScale * macroScale)}
              fadeOutAt={205}
            />
          </div>
        </AbsoluteFill>
      )}

      {/* ПОДСЦЕНА 2B: Филиалы школы + спутниковый контур */}
      {frame >= 220 && (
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

          {/* Плавающая карточка-акцент в свободной нижней правой зоне */}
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
