import React from "react";
import { motion } from "framer-motion";
import { AbsoluteFill, Easing, interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion";
import { AnimatedCursor } from "../components/Cursor";
import { APP_URL, GlowBackdrop, MacWindow, PhoneFrame } from "../components/DeviceFrames";
import { GeofenceMapScreen } from "../components/screens/GeofenceMapScreen";
import { LoginScreen } from "../components/screens/LoginScreen";
import { MobileCheckinScreen } from "../components/screens/MobileCheckinScreen";
import { PresenceDashboardScreen } from "../components/screens/PresenceDashboardScreen";

/**
 * Акт 1 (0–4.7с / 0–280 кадров):
 * 0–135f   : 3D-подъём 3 устройств «Я Здесь» (rotateX + глубина Z) с плавным удерживаемым кадром
 * 135–192f : Светлый кинетический экран («Без очередей. Без журналов. Без сбоев.»)
 * 192–280f : Новый экран входа «Я Здесь» + плавный наезд камеры + клик по «Войти» (кадр 248)
 */
export const Scene1Intro: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  // Фаза A: 3D Hero Rise (0..135f)
  const heroTitleIn = spring({ frame, fps, config: { damping: 18, stiffness: 110 } });
  const deviceRiseProgress = interpolate(frame, [4, 52], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: Easing.bezier(0.22, 1, 0.36, 1),
  });
  const riseY = interpolate(deviceRiseProgress, [0, 1], [170, 0]);
  const riseTiltX = interpolate(deviceRiseProgress, [0, 1], [22, 0]);
  const leftFan = interpolate(deviceRiseProgress, [0, 1], [45, 0]);
  const rightFan = interpolate(deviceRiseProgress, [0, 1], [-45, 0]);

  const heroDriftScale = interpolate(frame, [0, 135], [0.97, 1.035], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const heroExitOpacity = interpolate(frame, [122, 135], [1, 0], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  // Фаза B: 3-шаговый кинетический белый экран (132..194f)
  const whiteEnter = frame >= 132 && frame < 196;
  const word1 = spring({ frame: Math.max(0, frame - 135), fps, config: { damping: 16, stiffness: 150 } });
  const word2 = spring({ frame: Math.max(0, frame - 147), fps, config: { damping: 16, stiffness: 150 } });
  const word3 = spring({ frame: Math.max(0, frame - 159), fps, config: { damping: 16, stiffness: 150 } });
  const punchOutOpacity = interpolate(frame, [182, 194], [1, 0], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  // Фаза C: Экран входа + наезд камеры + клик на кадре 248 (188..280f)
  const loginFrame = frame - 188;
  const loginAppear = spring({
    frame: Math.max(0, loginFrame),
    fps,
    config: { damping: 17, stiffness: 105 },
  });
  const camZoomRaw = interpolate(frame, [202, 246], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: Easing.bezier(0.22, 1, 0.36, 1),
  });
  const camScale = interpolate(camZoomRaw, [0, 1], [1.0, 1.32]);
  const camTranslateY = interpolate(camZoomRaw, [0, 1], [0, -68]);

  const clickGlow = interpolate(frame, [247, 252, 275], [0, 1, 0.25], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const sceneExitOpacity = interpolate(frame, [266, 280], [1, 0], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  return (
    <AbsoluteFill style={{ backgroundColor: "#040814", opacity: sceneExitOpacity }}>
      {/* ФАЗА A: 3D Hero из 3 устройств */}
      {frame < 138 && (
        <AbsoluteFill style={{ opacity: heroExitOpacity }}>
          <GlowBackdrop variant="dark" />
          <div
            style={{
              position: "relative",
              width: "100%",
              height: "100%",
              transform: `scale(${heroDriftScale})`,
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
            }}
          >
            <motion.div
              style={{
                marginTop: 84,
                textAlign: "center",
                opacity: heroTitleIn,
                transform: `translateY(${interpolate(heroTitleIn, [0, 1], [28, 0])}px)`,
              }}
            >
              <div
                style={{
                  fontSize: 64,
                  fontWeight: 800,
                  letterSpacing: "-0.03em",
                  color: "#ffffff",
                  lineHeight: 1.08,
                }}
              >
                «Я Здесь» — <span style={{ color: "#60A5FA" }}>контроль нового уровня</span>
              </div>
              <div
                style={{
                  marginTop: 14,
                  fontSize: 22,
                  fontWeight: 500,
                  color: "#CBD5E1",
                }}
              >
                Камера и лицо • Филиалы на карте • Заявки учителей • Отчёты завучу
              </div>
            </motion.div>

            {/* 3 устройства с настоящей 3D-перспективой подъёма */}
            <div style={{ position: "relative", width: 1700, height: 700, marginTop: 34 }}>
              <div
                style={{
                  position: "absolute",
                  left: 35,
                  top: 110,
                  opacity: deviceRiseProgress,
                  transform: `translate3d(${leftFan}px, ${riseY}px, 0) perspective(1400px) rotateX(${riseTiltX}deg) rotate(-1.5deg)`,
                  transformOrigin: "center bottom",
                }}
              >
                <MacWindow width={760} theme="light" url={`${APP_URL}/presence`}>
                  <PresenceDashboardScreen scale={760 / 1320} radarFrame={frame} />
                </MacWindow>
              </div>

              <div
                style={{
                  position: "absolute",
                  right: 35,
                  top: 110,
                  opacity: deviceRiseProgress,
                  transform: `translate3d(${rightFan}px, ${riseY}px, 0) perspective(1400px) rotateX(${riseTiltX}deg) rotate(1.5deg)`,
                  transformOrigin: "center bottom",
                }}
              >
                <MacWindow width={760} theme="light" url={`${APP_URL}/settings`}>
                  <GeofenceMapScreen scale={760 / 1320} polyProgress={1} radarFrame={frame} />
                </MacWindow>
              </div>

              <div
                style={{
                  position: "absolute",
                  left: "50%",
                  top: 26,
                  opacity: deviceRiseProgress,
                  transform: `translateX(-50%) translateY(${riseY * 1.15}px) perspective(1400px) rotateX(${riseTiltX * 0.85}deg)`,
                  transformOrigin: "center bottom",
                  zIndex: 20,
                }}
              >
                <PhoneFrame width={295} variant="iphone">
                  <MobileCheckinScreen platform="iphone" width={295} pulseFrame={frame} variant="home" />
                </PhoneFrame>
              </div>
            </div>
          </div>
        </AbsoluteFill>
      )}

      {/* ФАЗА B: Кинетический 3-тактовый белый экран */}
      {whiteEnter && (
        <AbsoluteFill
          style={{
            backgroundColor: "#ffffff",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            opacity: punchOutOpacity,
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: 26, fontSize: 66, fontWeight: 800, letterSpacing: "-0.03em" }}>
            <span
              style={{
                color: "#111318",
                opacity: word1,
                transform: `translateY(${interpolate(word1, [0, 1], [24, 0])}px)`,
              }}
            >
              Без очередей.
            </span>
            <span
              style={{
                color: "#2D5BEF",
                opacity: word2,
                transform: `translateY(${interpolate(word2, [0, 1], [24, 0])}px)`,
              }}
            >
              Без журналов.
            </span>
            <span
              style={{
                color: "#1F9D5B",
                opacity: word3,
                transform: `translateY(${interpolate(word3, [0, 1], [24, 0])}px)`,
              }}
            >
              За 2 секунды.
            </span>
          </div>
        </AbsoluteFill>
      )}

      {/* ФАЗА C: Экран входа + наезд + клик на кадре 248 */}
      {frame >= 188 && (
        <AbsoluteFill>
          <GlowBackdrop variant="dark" />
          <div
            style={{
              position: "relative",
              width: "100%",
              height: "100%",
              transform: `scale(${camScale}) translate3d(0, ${camTranslateY}px, 0)`,
              transformOrigin: "center center",
            }}
          >
            <div
              style={{
                position: "absolute",
                top: 46,
                left: "50%",
                transform: "translateX(-50%)",
                padding: "8px 18px",
                borderRadius: 9999,
                backgroundColor: "rgba(42, 87, 236, 0.22)",
                border: "1px solid rgba(96, 165, 250, 0.4)",
                color: "#DCE5FF",
                fontSize: 14.5,
                fontWeight: 600,
                letterSpacing: "0.06em",
                opacity: loginAppear,
              }}
            >
              КАМЕРА + GPS • 3 РОЛИ ДОСТУПА • ЕДИНЫЙ СТИЛЬ
            </div>

            <motion.div
              style={{
                position: "absolute",
                left: 370,
                top: 152,
                opacity: loginAppear,
                transform: `translateY(${interpolate(loginAppear, [0, 1], [60, 0])}px)`,
              }}
            >
              <MacWindow width={1180} theme="light" url={APP_URL}>
                <LoginScreen clickGlow={clickGlow} pressed={frame >= 247 && frame <= 254} />
              </MacWindow>
            </motion.div>

            <AnimatedCursor
              waypoints={[
                { frame: 202, x: 1320, y: 820 },
                { frame: 242, x: 960, y: 700 },
              ]}
              clickFrames={[248]}
              inverseScale={1 / camScale}
              fadeOutAt={266}
            />
          </div>
        </AbsoluteFill>
      )}
    </AbsoluteFill>
  );
};
