import React from "react";
import { motion } from "framer-motion";
import { AbsoluteFill, interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion";
import { AnimatedCursor } from "../components/Cursor";
import { APP_URL, GlowBackdrop, MacWindow, PhoneFrame } from "../components/DeviceFrames";
import { GeofenceMapScreen } from "../components/screens/GeofenceMapScreen";
import { LoginScreen } from "../components/screens/LoginScreen";
import { MobileCheckinScreen } from "../components/screens/MobileCheckinScreen";
import { PresenceDashboardScreen } from "../components/screens/PresenceDashboardScreen";

/**
 * Сцена 1 (0–4с / 0–240 кадров):
 * 0–76f   : Hero из 3 устройств нового дизайна «Я Здесь» (Сегодня, iPhone Главная, Филиалы и карта)
 * 76–126f : Белый кинематографичный экран («Быстрее, точнее, прозрачнее.»)
 * 126–240f: Новый экран входа «Я Здесь» + плавный наезд камеры на кнопку «Войти» + клик курсора
 */
export const Scene1Intro: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  // Фаза A: 3 устройства (0..76f)
  const heroTitleIn = spring({ frame, fps, config: { damping: 16, stiffness: 120 } });
  const leftWindowIn = spring({ frame: Math.max(0, frame - 6), fps, config: { damping: 15, stiffness: 105 } });
  const rightWindowIn = spring({ frame: Math.max(0, frame - 10), fps, config: { damping: 15, stiffness: 105 } });
  const phoneIn = spring({ frame: Math.max(0, frame - 14), fps, config: { damping: 14, stiffness: 115 } });
  const heroScale = interpolate(frame, [0, 76], [0.97, 1.04], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const heroExitOpacity = interpolate(frame, [66, 76], [1, 0], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  // Фаза B: Белый кинетический экран (75..126f)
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
  const camScale = interpolate(cameraZoomProgress, [0, 1], [1.0, 1.32]);
  const camTranslateY = interpolate(cameraZoomProgress, [0, 1], [0, -68]);

  const clickGlow = interpolate(frame, [191, 196, 220], [0, 1, 0.25], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const sceneExitOpacity = interpolate(frame, [224, 240], [1, 0], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  return (
    <AbsoluteFill style={{ backgroundColor: "#040814", opacity: sceneExitOpacity }}>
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
                marginTop: 86,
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
                Камера и лицо • Филиалы на карте • Раздельные роли • Отчёты завучу
              </div>
            </motion.div>

            {/* 3 плавающих устройства */}
            <div style={{ position: "relative", width: 1700, height: 700, marginTop: 34 }}>
              {/* Левый экран: Обновлённая панель «Сегодня» */}
              <motion.div
                style={{
                  position: "absolute",
                  left: 35,
                  top: 110,
                  opacity: leftWindowIn,
                  transform: `translateY(${interpolate(leftWindowIn, [0, 1], [110, 0])}px) rotate(-1.5deg)`,
                }}
              >
                <MacWindow width={760} theme="light" url={`${APP_URL}/presence`}>
                  <PresenceDashboardScreen scale={760 / 1320} radarFrame={frame} />
                </MacWindow>
              </motion.div>

              {/* Правый экран: Настройки школы и филиалов */}
              <motion.div
                style={{
                  position: "absolute",
                  right: 35,
                  top: 110,
                  opacity: rightWindowIn,
                  transform: `translateY(${interpolate(rightWindowIn, [0, 1], [110, 0])}px) rotate(1.5deg)`,
                }}
              >
                <MacWindow width={760} theme="light" url={`${APP_URL}/settings`}>
                  <GeofenceMapScreen scale={760 / 1320} polyProgress={1} radarFrame={frame} />
                </MacWindow>
              </motion.div>

              {/* Центральный iPhone поверх — новый дизайн 01-home */}
              <motion.div
                style={{
                  position: "absolute",
                  left: "50%",
                  top: 26,
                  opacity: phoneIn,
                  transform: `translateX(-50%) translateY(${interpolate(phoneIn, [0, 1], [140, 0])}px)`,
                  zIndex: 20,
                }}
              >
                <PhoneFrame width={295} variant="iphone">
                  <MobileCheckinScreen platform="iphone" width={295} pulseFrame={frame} variant="home" />
                </PhoneFrame>
              </motion.div>
            </div>
          </div>
        </AbsoluteFill>
      )}

      {/* ФАЗА B: Контрастный белый экран */}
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
              fontSize: 80,
              fontWeight: 800,
              letterSpacing: "-0.035em",
              color: "#111318",
              transform: `scale(${interpolate(punchSpring, [0, 1], [0.92, 1])})`,
              opacity: punchSpring,
            }}
          >
            Быстрее, точнее, <span style={{ color: "#2D5BEF" }}>прозрачнее.</span>
          </motion.div>
        </AbsoluteFill>
      )}

      {/* ФАЗА C: Обновлённый экран входа + зум + клик */}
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
              <MacWindow width={1180} theme="light" url={APP_URL}>
                <LoginScreen clickGlow={clickGlow} pressed={frame >= 191 && frame <= 198} />
              </MacWindow>
            </motion.div>

            {/* Курсор внутри координат камеры: бьёт точно в кнопку «Войти» */}
            <AnimatedCursor
              waypoints={[
                { frame: 145, x: 1320, y: 820 },
                { frame: 186, x: 960, y: 700 },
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
