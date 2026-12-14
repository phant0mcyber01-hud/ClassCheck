import React from "react";
import { motion } from "framer-motion";
import { CalendarClock, CheckCircle2, Clock } from "lucide-react";
import { AbsoluteFill, Easing, interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion";
import { AnimatedCursor } from "../components/Cursor";
import { GlowBackdrop, PhoneFrame } from "../components/DeviceFrames";
import { MobileCheckinScreen } from "../components/screens/MobileCheckinScreen";

/**
 * Акт 3 (11.3–17.0с / глобально 680–1020f / локально 0–340f):
 * Заявки учителей: «Предупредить школу» (07-absence-notice) и «Почему опоздали?» (06-late-reason).
 * Клик по кнопке отправки заявки на локальном кадре 110 (глобально 790), подтверждение на 135f (глобально 815).
 */
export const Scene3Requests: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const enterOpacity = interpolate(frame, [0, 14], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const exitOpacity = interpolate(frame, [324, 340], [1, 0], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  const headSpring = spring({ frame, fps, config: { damping: 17, stiffness: 115 } });
  const phone1In = interpolate(frame, [8, 46], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: Easing.bezier(0.22, 1, 0.36, 1),
  });
  const phone2In = interpolate(frame, [18, 56], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: Easing.bezier(0.22, 1, 0.36, 1),
  });

  const absenceTab = frame < 55 ? "absent" : "later";
  const absenceSent = frame >= 112;
  const badgePop = spring({
    frame: Math.max(0, frame - 130),
    fps,
    config: { damping: 14, stiffness: 145 },
  });

  return (
    <AbsoluteFill style={{ opacity: enterOpacity * exitOpacity }}>
      <GlowBackdrop variant="dark" />

      {/* Заголовок сверху */}
      <motion.div
        style={{
          position: "absolute",
          top: 56,
          left: 0,
          right: 0,
          textAlign: "center",
          opacity: headSpring,
          transform: `translateY(${interpolate(headSpring, [0, 1], [24, 0])}px)`,
        }}
      >
        <div style={{ fontSize: 54, fontWeight: 800, letterSpacing: "-0.03em", color: "#ffffff" }}>
          Опоздания и отгулы — <span style={{ color: "#60A5FA" }}>без лишних звонков</span>
        </div>
        <div style={{ fontSize: 20, color: "#CBD5E1", marginTop: 10 }}>
          Учитель заранее предупреждает школу или указывает причину — всё сразу в журнале
        </div>
      </motion.div>

      {/* Два смартфона с живой 3D-перспективой */}
      <div
        style={{
          position: "relative",
          width: "100%",
          height: "100%",
          display: "flex",
          alignItems: "flex-end",
          justifyContent: "center",
          gap: 340,
          paddingBottom: 62,
          boxSizing: "border-box",
        }}
      >
        {/* Левый телефон: Предупредить школу */}
        <div
          style={{
            opacity: phone1In,
            transform: `translateY(${interpolate(phone1In, [0, 1], [120, 0])}px) perspective(1500px) rotateY(7deg)`,
            transformOrigin: "center bottom",
          }}
        >
          <PhoneFrame width={320} variant="iphone">
            <MobileCheckinScreen
              platform="iphone"
              width={320}
              pulseFrame={frame}
              variant="absence-notice"
              absenceTab={absenceTab}
              absenceSent={absenceSent}
            />
          </PhoneFrame>
        </div>

        {/* Правый телефон: Причина опоздания */}
        <div
          style={{
            opacity: phone2In,
            transform: `translateY(${interpolate(phone2In, [0, 1], [140, 0])}px) perspective(1500px) rotateY(-7deg)`,
            transformOrigin: "center bottom",
          }}
        >
          <PhoneFrame width={320} variant="android">
            <MobileCheckinScreen
              platform="android"
              width={320}
              pulseFrame={frame}
              variant="late-reason"
            />
          </PhoneFrame>
        </div>
      </div>

      {/* Центральные карточки связи между двумя телефонами */}
      <div
        style={{
          position: "absolute",
          left: "50%",
          top: 520,
          transform: "translate(-50%, -50%)",
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          gap: 14,
          zIndex: 30,
        }}
      >
        <div
          style={{
            padding: "12px 18px",
            borderRadius: 18,
            backgroundColor: "rgba(14, 23, 44, 0.92)",
            border: "1px solid rgba(96, 165, 250, 0.45)",
            boxShadow: "0 18px 40px rgba(0, 0, 0, 0.45)",
            display: "flex",
            alignItems: "center",
            gap: 10,
            color: "#ffffff",
            fontSize: 14.5,
            fontWeight: 600,
          }}
        >
          <CalendarClock size={18} color="#60A5FA" />
          <span>Заранее · Не приду / Позже</span>
        </div>

        <div
          style={{
            padding: "12px 18px",
            borderRadius: 18,
            backgroundColor: "rgba(14, 23, 44, 0.92)",
            border: "1px solid rgba(251, 191, 36, 0.45)",
            boxShadow: "0 18px 40px rgba(0, 0, 0, 0.45)",
            display: "flex",
            alignItems: "center",
            gap: 10,
            color: "#ffffff",
            fontSize: 14.5,
            fontWeight: 600,
          }}
        >
          <Clock size={18} color="#FBBF24" />
          <span>Фиксация причины (+16 мин)</span>
        </div>

        {frame >= 125 && (
          <motion.div
            style={{
              padding: "12px 18px",
              borderRadius: 18,
              backgroundColor: "#064E3B",
              border: "1.5px solid #34D399",
              boxShadow: "0 20px 45px rgba(0, 0, 0, 0.55)",
              display: "flex",
              alignItems: "center",
              gap: 9,
              color: "#ECFDF5",
              fontSize: 14.5,
              fontWeight: 700,
              opacity: badgePop,
              transform: `scale(${interpolate(badgePop, [0, 1], [0.85, 1])})`,
            }}
          >
            <CheckCircle2 size={18} color="#34D399" />
            <span>Отображается у администратора</span>
          </motion.div>
        )}
      </div>

      {/* Курсор кликает «Отправить администратору» на левом телефоне (локально 110f = глоб 790) */}
      <AnimatedCursor
        waypoints={[
          { frame: 70, x: 820, y: 780 },
          { frame: 104, x: 620, y: 964 },
        ]}
        clickFrames={[110]}
        fadeOutAt={142}
      />
    </AbsoluteFill>
  );
};
