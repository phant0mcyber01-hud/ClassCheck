import React from "react";
import { motion } from "framer-motion";
import { Camera, CheckCircle2, MapPin, ScanFace, ShieldCheck } from "lucide-react";
import { AbsoluteFill, Easing, interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion";
import { AnimatedCursor } from "../components/Cursor";
import { GlowBackdrop, PhoneFrame } from "../components/DeviceFrames";
import { MobileCheckinScreen, type MobileScreenVariant } from "../components/screens/MobileCheckinScreen";

/**
 * Акт 2 (4.7–11.3с / глобально 280–680f / локально 0–400f):
 * Полный живой сценарий отметки учителя на 3D-iPhone:
 * 0–130f   : Шаг 1 — Геозона и филиал: дистанция сближается (86 -> 14 м), курсор кликает «Отметить приход» (95f / глоб 375)
 * 130–265f : Шаг 2 — Камера и 128-D сверка: 2 живых кадра -> 98% сходство (глоб 520 chime)
 * 265–400f : Шаг 3 — Успешная отметка (05-check-in-success): чекмарк, 07:58, Вовремя
 */
export const Scene2TeacherFlow: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const enterOpacity = interpolate(frame, [0, 14], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const exitOpacity = interpolate(frame, [384, 400], [1, 0], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  // 3D-позиционирование iPhone слева-по центру
  const phoneEnter = interpolate(frame, [0, 34], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: Easing.bezier(0.22, 1, 0.36, 1),
  });
  const phoneRotateY = interpolate(phoneEnter, [0, 1], [16, 4]);
  const phoneFloat = Math.sin(frame / 22) * 5;

  // Текущий шаг сценария
  const stepIndex: 0 | 1 | 2 = frame < 130 ? 0 : frame < 265 ? 1 : 2;
  const variant: MobileScreenVariant =
    stepIndex === 0 ? "home" : stepIndex === 1 ? "face-scan" : "success";

  const gpsDistMeters = interpolate(frame, [10, 75], [86, 14], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: Easing.out(Easing.cubic),
  });
  const faceStep: 1 | 2 = frame < 195 ? 1 : 2;

  // Плавный переход экрана при смене шага
  const stepPop = spring({
    frame: stepIndex === 0 ? frame : stepIndex === 1 ? frame - 130 : frame - 265,
    fps,
    config: { damping: 16, stiffness: 140 },
  });

  const steps = [
    {
      num: "01",
      title: "GPS + автовыбор филиала",
      desc: "Система определяет основной корпус или ближайший филиал по контуру (без подмены Mock GPS).",
      Icon: MapPin,
    },
    {
      num: "02",
      title: "Камера + 2 живых кадра",
      desc: "Модели предзагружаются в фоне: 128-мерный вектор лица за 1,5 секунды, защита от фото.",
      Icon: ScanFace,
    },
    {
      num: "03",
      title: "Подтверждено сервером",
      desc: "Точное время фиксируется в Postgres, а завуч мгновенно видит приход в отчёте.",
      Icon: ShieldCheck,
    },
  ];

  return (
    <AbsoluteFill style={{ opacity: enterOpacity * exitOpacity }}>
      <GlowBackdrop variant="light" />

      <div
        style={{
          position: "relative",
          width: "100%",
          height: "100%",
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          padding: "0 135px 0 210px",
          boxSizing: "border-box",
        }}
      >
        {/* Левая часть: 3D iPhone с живым потоком */}
        <div
          style={{
            position: "relative",
            transform: `translateY(${interpolate(phoneEnter, [0, 1], [60, 0]) + phoneFloat}px) perspective(1500px) rotateY(${phoneRotateY}deg) scale(${interpolate(stepPop, [0, 1], [0.985, 1])})`,
          }}
        >
          <PhoneFrame width={365} variant="iphone">
            <MobileCheckinScreen
              platform="iphone"
              width={365}
              pulseFrame={frame}
              variant={variant}
              gpsDistMeters={gpsDistMeters}
              faceStep={faceStep}
            />
          </PhoneFrame>
        </div>

        {/* Правая часть: Типографика + 3 живых шага */}
        <div style={{ width: 780, display: "flex", flexDirection: "column", gap: 22 }}>
          <div>
            <div
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: 8,
                padding: "6px 14px",
                borderRadius: 9999,
                backgroundColor: "#EEF2FE",
                color: "#2D5BEF",
                fontSize: 13.5,
                fontWeight: 700,
                letterSpacing: "0.06em",
              }}
            >
              <Camera size={15} color="#2D5BEF" />
              <span>МОБИЛЬНОЕ ПРИЛОЖЕНИЕ УЧИТЕЛЯ</span>
            </div>
            <div
              style={{
                marginTop: 16,
                fontSize: 64,
                fontWeight: 800,
                letterSpacing: "-0.035em",
                lineHeight: 1.06,
                color: "#111318",
              }}
            >
              Отметка прихода — <span style={{ color: "#2D5BEF" }}>в одно касание.</span>
            </div>
          </div>

          <div style={{ display: "flex", flexDirection: "column", gap: 14, marginTop: 8 }}>
            {steps.map(({ num, title, desc, Icon }, idx) => {
              const isActive = idx === stepIndex;
              const isDone = idx < stepIndex;
              return (
                <motion.div
                  key={num}
                  style={{
                    borderRadius: 22,
                    padding: "20px 24px",
                    backgroundColor: isActive ? "#ffffff" : "rgba(255, 255, 255, 0.72)",
                    border: isActive
                      ? "2px solid #2D5BEF"
                      : isDone
                        ? "1.5px solid #A7F3D0"
                        : "1px solid #DDE1E8",
                    boxShadow: isActive ? "0 20px 45px rgba(45, 91, 239, 0.14)" : "none",
                    display: "flex",
                    alignItems: "flex-start",
                    gap: 16,
                    transform: isActive ? "translateX(8px) scale(1.01)" : "scale(1)",
                    opacity: idx <= stepIndex ? 1 : 0.62,
                  }}
                >
                  <div
                    style={{
                      width: 44,
                      height: 44,
                      borderRadius: 14,
                      backgroundColor: isDone ? "#EAF6EF" : isActive ? "#2D5BEF" : "#EEF2FE",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      flexShrink: 0,
                    }}
                  >
                    {isDone ? (
                      <CheckCircle2 size={22} color="#1F9D5B" />
                    ) : (
                      <Icon size={22} color={isActive ? "#ffffff" : "#2D5BEF"} />
                    )}
                  </div>
                  <div>
                    <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                      <span
                        style={{
                          fontSize: 12,
                          fontWeight: 700,
                          color: isDone ? "#1F9D5B" : "#2D5BEF",
                          fontFamily: '"JetBrains Mono", monospace',
                        }}
                      >
                        {num}
                      </span>
                      <span style={{ fontSize: 19, fontWeight: 700, color: "#111318" }}>{title}</span>
                    </div>
                    <div style={{ fontSize: 14.5, color: "#5A606C", marginTop: 4, lineHeight: 1.45 }}>
                      {desc}
                    </div>
                  </div>
                </motion.div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Курсор нажимает «Отметить приход» внутри iPhone (локальный кадр 95 = глобально 375) */}
      <AnimatedCursor
        waypoints={[
          { frame: 48, x: 560, y: 820 },
          { frame: 90, x: 392, y: 748 },
        ]}
        clickFrames={[95]}
        fadeOutAt={122}
      />
    </AbsoluteFill>
  );
};
