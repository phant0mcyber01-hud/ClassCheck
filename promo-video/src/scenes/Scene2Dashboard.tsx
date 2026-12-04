import React from "react";
import { motion } from "framer-motion";
import { CheckCircle2, MapPin, ShieldCheck } from "lucide-react";
import { AbsoluteFill, interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion";
import { AnimatedCursor } from "../components/Cursor";
import { GlowBackdrop, MacWindow } from "../components/DeviceFrames";
import { GeofenceMapScreen } from "../components/screens/GeofenceMapScreen";
import { PresenceDashboardScreen } from "../components/screens/PresenceDashboardScreen";

/**
 * Сцена 2 (4–10с / 240–600f локально 0–360f):
 * 0–100f  : Появление главного тёмного дашборда (Монитор присутствия) с мягким 3D-наклоном
 * 100–220f: Макро-наезд виртуальной камеры (scale + translate) на «+ Добавить отметку»,
 *           клик курсора и всплывающее изумрудное уведомление «Приход подтверждён»
 * 220–360f: Плавный переход на спутниковую карту со 5-угольной геозоной и карточкой характеристик
 */
export const Scene2Dashboard: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  // Вход сцены
  const enterOpacity = interpolate(frame, [0, 14], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  // --- Подсцена 2A: Монитор присутствия + макро-зум (0..225f) ---
  const tiltIn = spring({ frame, fps, config: { damping: 18, stiffness: 95 } });
  const zoomToBtn = spring({
    frame: Math.max(0, frame - 92),
    fps,
    config: { damping: 20, stiffness: 68, mass: 1.15 },
  });

  const tiltDeg = interpolate(tiltIn, [0, 1], [9, 0]);
  const baseScale = interpolate(tiltIn, [0, 1], [0.9, 1]);
  const macroScale = interpolate(zoomToBtn, [0, 1], [1, 1.82]);
  const macroX = interpolate(zoomToBtn, [0, 1], [0, -410]);
  const macroY = interpolate(zoomToBtn, [0, 1], [0, 275]);

  const toastSpring = spring({
    frame: Math.max(0, frame - 156),
    fps,
    config: { damping: 14, stiffness: 150 },
  });

  const dashFadeOut = interpolate(frame, [212, 228], [1, 0], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  // --- Подсцена 2B: Спутниковая карта с 5-угольной геозоной (222..360f) ---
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
  const mapCamScale = interpolate(mapZoom, [0, 1], [1.0, 1.46]);
  const mapCamX = interpolate(mapZoom, [0, 1], [0, -295]);
  const mapCamY = interpolate(mapZoom, [0, 1], [0, -45]);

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

      {/* ПОДСЦЕНА 2A: Главный дашборд + макро-зум + клик + тост */}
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
                backgroundColor: "rgba(15, 37, 71, 0.85)",
                border: "1px solid rgba(56, 189, 248, 0.35)",
                color: "#e2e8f0",
                fontSize: 14,
                fontWeight: 600,
                letterSpacing: "0.05em",
                opacity: 1 - zoomToBtn,
              }}
            >
              <span style={{ width: 8, height: 8, borderRadius: "9999px", backgroundColor: "#34d399" }} />
              ЖИВОЙ МОНИТОР ПРИСУТСТВИЯ • SUPABASE REALTIME
            </div>

            {/* MacWindow: 1320 x 825 (1440x900) => left=300, top=108 */}
            <motion.div style={{ position: "absolute", left: 300, top: 108 }}>
              <MacWindow width={1320} theme="dark" url="classcheck-school.netlify.app/presence">
                <PresenceDashboardScreen
                  clicked={frame >= 153}
                  clickPulse={toastSpring}
                  radarFrame={frame}
                />

                {/* Изумрудная всплывающая карточка после клика по «+ Добавить отметку» */}
                {frame >= 155 && (
                  <motion.div
                    style={{
                      position: "absolute",
                      right: 26,
                      top: 88,
                      padding: "12px 16px",
                      borderRadius: 12,
                      background: "rgba(6, 78, 59, 0.96)",
                      border: "1px solid rgba(52, 211, 153, 0.55)",
                      boxShadow: "0 20px 45px rgba(0, 0, 0, 0.55)",
                      display: "flex",
                      alignItems: "center",
                      gap: 10,
                      color: "#ecfdf5",
                      opacity: toastSpring,
                      transform: `translateY(${interpolate(toastSpring, [0, 1], [-14, 0])}px) scale(${interpolate(toastSpring, [0, 1], [0.92, 1])})`,
                    }}
                  >
                    <CheckCircle2 size={20} color="#34d399" style={{ flexShrink: 0 }} />
                    <div
                      style={{
                        display: "flex",
                        flexDirection: "column",
                        gap: 3,
                        lineHeight: 1.35,
                      }}
                    >
                      <div style={{ fontSize: 13, fontWeight: 700, whiteSpace: "nowrap" }}>
                        Отметка зафиксирована сервером
                      </div>
                      <div style={{ fontSize: 11, color: "#a7f3d0", whiteSpace: "nowrap" }}>
                        08:08 • FACE ID VERIFIED • AUDIT LOGGED
                      </div>
                    </div>
                  </motion.div>
                )}
              </MacWindow>
            </motion.div>

            {/* Курсор внутри камеры -> кликает по «+ Добавить отметку» (1504, 192) */}
            <AnimatedCursor
              waypoints={[
                { frame: 105, x: 1120, y: 420 },
                { frame: 146, x: 1504, y: 192 },
              ]}
              clickFrames={[152]}
              inverseScale={1 / (baseScale * macroScale)}
              fadeOutAt={205}
            />
          </div>
        </AbsoluteFill>
      )}

      {/* ПОДСЦЕНА 2B: Спутниковая карта + 5-угольная геозона */}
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
              <MacWindow width={1320} theme="dark" url="classcheck-school.netlify.app/settings">
                <GeofenceMapScreen polyProgress={polyProgress} radarFrame={frame} />
              </MacWindow>
            </motion.div>
          </div>

          {/* Плавающая карточка-акцент в свободной правой зоне кадра (вне зума, чтобы не обрезалась) */}
          <motion.div
            style={{
              position: "absolute",
              right: 52,
              top: 68,
              padding: "16px 22px",
              borderRadius: 16,
              background: "rgba(15, 23, 42, 0.94)",
              border: "1px solid rgba(59, 130, 246, 0.55)",
              backdropFilter: "blur(14px)",
              boxShadow: "0 24px 55px rgba(0, 0, 0, 0.55)",
              display: "flex",
              alignItems: "center",
              gap: 14,
              color: "#f8fafc",
              opacity: mapBadgeSpring,
              transform: `scale(${interpolate(mapBadgeSpring, [0, 1], [0.88, 1])}) translateY(${interpolate(mapBadgeSpring, [0, 1], [16, 0])}px)`,
            }}
          >
            <span
              style={{
                width: 40,
                height: 40,
                borderRadius: 11,
                background: "linear-gradient(135deg, #2563eb, #1e3a8a)",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                flexShrink: 0,
              }}
            >
              <MapPin size={21} color="#fff" />
            </span>
            <div>
              <div style={{ fontSize: 16, fontWeight: 700, display: "flex", alignItems: "center", gap: 6 }}>
                Контур территории школы <ShieldCheck size={16} color="#34d399" />
              </div>
              <div style={{ fontSize: 12.5, color: "#93c5fd", marginTop: 3 }}>
                Спутник Esri • 4-угольник / 5-угольник • ~23 779 м²
              </div>
            </div>
          </motion.div>
        </AbsoluteFill>
      )}
    </AbsoluteFill>
  );
};
