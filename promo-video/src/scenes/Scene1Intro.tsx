import React from "react";
import { motion } from "framer-motion";
import { AbsoluteFill, interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion";
import { AnimatedCursor } from "../components/Cursor";
import { GlowBackdrop, MacWindow, PhoneFrame } from "../components/DeviceFrames";
import { GeofenceMapScreen } from "../components/screens/GeofenceMapScreen";
import { LoginScreen } from "../components/screens/LoginScreen";
import { MobileCheckinScreen } from "../components/screens/MobileCheckinScreen";
import { PresenceDashboardScreen } from "../components/screens/PresenceDashboardScreen";

/**
 * Сцена 1 (0–4с / 0–240 кадров):
 * 0–75f   : Герой из 3 устройств (ПК Дашборд, iPhone, ПК Карта) на тёмном фоне + пружинный заезд
 * 75–125f : Белый кинематографичный текст («Точность и порядок в один клик.») как в референсе
 * 125–240f: Экран входа + плавный наезд камеры (scale + translate) на кнопку «Войти в панель» + клик курсора
 */
export const Scene1Intro: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  // Фаза A: 3 устройства (0..75f)
  const heroTitleIn = spring({ frame, fps, config: { damping: 16, stiffness: 120 } });
  const leftWindowIn = spring({ frame: Math.max(0, frame - 6), fps, config: { damping: 15, stiffness: 105 } });
  const rightWindowIn = spring({ frame: Math.max(0, frame - 10), fps, config: { damping: 15, stiffness: 105 } });
  const phoneIn = spring({ frame: Math.max(0, frame - 14), fps, config: { damping: 14, stiffness: 115 } });
  const heroScale = interpolate(frame, [0, 75], [0.97, 1.04], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const heroExitOpacity = interpolate(frame, [66, 76], [1, 0], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  // Фаза B: Белый кинетический экран (75..125f)
  const whiteEnter = frame >= 73 && frame < 128;
  const punchSpring = spring({
    frame: Math.max(0, frame - 76),
    fps,
    config: { damping: 15, stiffness: 130 },
  });
  const punchOutOpacity = interpolate(frame, [116, 126], [1, 0], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  // Фаза C: Экран входа + наезд камеры + клик (125..240f)
  const loginFrame = frame - 125;
  const loginAppear = spring({
    frame: Math.max(0, loginFrame),
    fps,
    config: { damping: 16, stiffness: 110 },
  });
  const cameraZoomProgress = spring({
    frame: Math.max(0, loginFrame - 12),
    fps,
    config: { damping: 20, stiffness: 75, mass: 1.1 },
  });
  const camScale = interpolate(cameraZoomProgress, [0, 1], [1.0, 1.56]);
  const camTranslateY = interpolate(cameraZoomProgress, [0, 1], [0, -155]);

  // Вспышка кнопки после клика на кадре 192 (loginFrame === 67)
  const clickGlow = interpolate(frame, [191, 196, 220], [0, 1, 0.25], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const sceneExitOpacity = interpolate(frame, [224, 240], [1, 0], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  return (
    <AbsoluteFill style={{ backgroundColor: "#020617", opacity: sceneExitOpacity }}>
      {/* ФАЗА A: Hero из 3 устройств */}
      {frame < 80 && (
        <AbsoluteFill style={{ opacity: heroExitOpacity }}>
          <GlowBackdrop variant="dark" />
          <div
            style={{
              position: "relative",
              width: "100%",
              height: "100%",
              transform: `scale(${heroScale})`,
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
            }}
          >
            <motion.div
              style={{
                marginTop: 94,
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
                  color: "#f8fafc",
                  lineHeight: 1.08,
                }}
              >
                Учёт времени учителей{" "}
                <span style={{ color: "#60a5fa" }}>нового уровня</span>
              </div>
              <div
                style={{
                  marginTop: 14,
                  fontSize: 22,
                  fontWeight: 500,
                  color: "#94a3b8",
                }}
              >
                Геозона на карте • Face ID и отпечаток • Импорт из Excel и Google Таблиц
              </div>
            </motion.div>

            {/* 3 плавающих устройства */}
            <div style={{ position: "relative", width: 1700, height: 700, marginTop: 34 }}>
              {/* Левый экран: Тёмный монитор присутствия */}
              <motion.div
                style={{
                  position: "absolute",
                  left: 35,
                  top: 110,
                  opacity: leftWindowIn,
                  transform: `translateY(${interpolate(leftWindowIn, [0, 1], [110, 0])}px) rotate(-1.5deg)`,
                }}
              >
                <MacWindow width={760} theme="dark" url="classcheck-school.netlify.app/presence">
                  <PresenceDashboardScreen scale={760 / 1320} radarFrame={frame} />
                </MacWindow>
              </motion.div>

              {/* Правый экран: Спутниковая карта и 5-угольник */}
              <motion.div
                style={{
                  position: "absolute",
                  right: 35,
                  top: 110,
                  opacity: rightWindowIn,
                  transform: `translateY(${interpolate(rightWindowIn, [0, 1], [110, 0])}px) rotate(1.5deg)`,
                }}
              >
                <MacWindow width={760} theme="dark" url="classcheck-school.netlify.app/settings">
                  <GeofenceMapScreen scale={760 / 1320} polyProgress={1} radarFrame={frame} />
                </MacWindow>
              </motion.div>

              {/* Центральный iPhone поверх */}
              <motion.div
                style={{
                  position: "absolute",
                  left: "50%",
                  top: 30,
                  opacity: phoneIn,
                  transform: `translateX(-50%) translateY(${interpolate(phoneIn, [0, 1], [140, 0])}px)`,
                  zIndex: 20,
                }}
              >
                <PhoneFrame width={295} variant="iphone">
                  <MobileCheckinScreen platform="iphone" width={295} pulseFrame={frame} />
                </PhoneFrame>
              </motion.div>
            </div>
          </div>
        </AbsoluteFill>
      )}

      {/* ФАЗА B: Контрастный белый экран (00:02 как в референсе) */}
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
          <motion.div
            style={{
              fontSize: 82,
              fontWeight: 800,
              letterSpacing: "-0.035em",
              color: "#0f172a",
              transform: `scale(${interpolate(punchSpring, [0, 1], [0.92, 1])})`,
              opacity: punchSpring,
            }}
          >
            Точность и порядок <span style={{ color: "#1d4ed8" }}>в один клик.</span>
          </motion.div>
        </AbsoluteFill>
      )}

      {/* ФАЗА C: Окно входа + наезд виртуальной камеры на «Войти в панель» + клик */}
      {frame >= 122 && (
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
            {/* Верхний бейдж */}
            <div
              style={{
                position: "absolute",
                top: 48,
                left: "50%",
                transform: "translateX(-50%)",
                padding: "8px 18px",
                borderRadius: 9999,
                backgroundColor: "rgba(15, 37, 71, 0.85)",
                border: "1px solid rgba(59, 130, 246, 0.35)",
                color: "#93c5fd",
                fontSize: 15,
                fontWeight: 600,
                letterSpacing: "0.06em",
                opacity: loginAppear,
              }}
            >
              ICLOUD KEYCHAIN • FACE ID • GOOGLE PASSWORD MANAGER
            </div>

            {/* Окно браузера со сценой входа (1180x737.5) */}
            <motion.div
              style={{
                position: "absolute",
                left: 370,
                top: 152,
                opacity: loginAppear,
                transform: `translateY(${interpolate(loginAppear, [0, 1], [70, 0])}px)`,
              }}
            >
              <MacWindow width={1180} theme="light" url="classcheck-school.netlify.app">
                <LoginScreen clickGlow={clickGlow} pressed={frame >= 191 && frame <= 198} />
              </MacWindow>
            </motion.div>

            {/* Курсор внутри координат камеры: бьёт точно в центр кнопки «Войти в панель» (960, 674) */}
            <AnimatedCursor
              waypoints={[
                { frame: 145, x: 1320, y: 810 },
                { frame: 186, x: 960, y: 674 },
              ]}
              clickFrames={[192]}
              inverseScale={1 / camScale}
              fadeOutAt={218}
            />
          </div>
        </AbsoluteFill>
      )}
    </AbsoluteFill>
  );
};
