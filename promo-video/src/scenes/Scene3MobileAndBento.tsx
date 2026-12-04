import React from "react";
import { motion } from "framer-motion";
import { CheckCircle2, FileSpreadsheet, Fingerprint, Shield, Smartphone, UserCheck } from "lucide-react";
import { AbsoluteFill, interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion";
import { AnimatedCursor } from "../components/Cursor";
import { GlowBackdrop, PhoneFrame } from "../components/DeviceFrames";
import { ImportPreviewMini, PlatformsPreviewMini } from "../components/screens/BentoMiniScreens";
import { MobileCheckinScreen } from "../components/screens/MobileCheckinScreen";

/**
 * Сцена 3 (10–15с / локально 0–300f):
 * 0–135f  : Светлый студийный экран с двумя смартфонами (iPhone Face ID + Android Отпечаток) как 00:14 референса
 * 135–300f: Тёмная сетка 2×3 Bento-карточек ключевых фич с живой анимацией и переключением роли курсором
 */
export const Scene3MobileAndBento: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  // --- Подсцена 3A: Dual Phone Showcase (0..138f) ---
  const enterLight = interpolate(frame, [0, 12], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const textSpring = spring({ frame: Math.max(0, frame - 4), fps, config: { damping: 16, stiffness: 120 } });
  const iphoneSpring = spring({ frame: Math.max(0, frame - 8), fps, config: { damping: 15, stiffness: 100 } });
  const androidSpring = spring({ frame: Math.max(0, frame - 16), fps, config: { damping: 15, stiffness: 100 } });
  const floatPhone = Math.sin(frame / 18) * 6;
  const exitLight = interpolate(frame, [126, 138], [1, 0], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  // --- Подсцена 3B: Bento 2x3 Grid (135..300f) ---
  const bentoFrame = frame - 135;
  const cardSpring = (idx: number) =>
    spring({
      frame: Math.max(0, bentoFrame - idx * 6),
      fps,
      config: { damping: 16, stiffness: 135 },
    });

  // Интерактивное переключение роли в 4-й карточке после клика на локальном кадре 225 (bentoFrame === 90)
  const roleToggleProgress = spring({
    frame: Math.max(0, frame - 225),
    fps,
    config: { damping: 15, stiffness: 160 },
  });
  const isAdminSelected = frame >= 225;

  // Анимация рисования SVG-пятиугольника в 1-й карточке
  const polyDraw = spring({
    frame: Math.max(0, bentoFrame - 12),
    fps,
    config: { damping: 20, stiffness: 80 },
  });

  const sceneExit = interpolate(frame, [286, 300], [1, 0], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  return (
    <AbsoluteFill style={{ opacity: sceneExit }}>
      {/* ПОДСЦЕНА 3A: Светлая студия iPhone + Android */}
      {frame < 142 && (
        <AbsoluteFill style={{ opacity: enterLight * exitLight }}>
          <GlowBackdrop variant="light" />
          <div
            style={{
              position: "relative",
              width: "100%",
              height: "100%",
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              padding: "0 130px",
              boxSizing: "border-box",
            }}
          >
            {/* Левая колонка: типографика */}
            <motion.div
              style={{
                width: 720,
                opacity: textSpring,
                transform: `translateY(${interpolate(textSpring, [0, 1], [36, 0])}px)`,
              }}
            >
              <div
                style={{
                  fontSize: 15,
                  fontWeight: 700,
                  letterSpacing: "0.14em",
                  color: "#1d4ed8",
                  marginBottom: 18,
                }}
              >
                IPHONE SAFARI PWA • ANDROID APK
              </div>
              <div
                style={{
                  fontSize: 72,
                  fontWeight: 800,
                  letterSpacing: "-0.035em",
                  lineHeight: 1.06,
                  color: "#0f172a",
                }}
              >
                Каждая отметка — <span style={{ color: "#1d4ed8" }}>за 2 секунды.</span>
              </div>
              <div
                style={{
                  marginTop: 22,
                  fontSize: 25,
                  lineHeight: 1.45,
                  color: "#475569",
                  fontWeight: 500,
                }}
              >
                Нативный Face ID, сканер отпечатка, защита от подмены Mock GPS и автоматические уведомления об
                обновлениях APK.
              </div>

              <div
                style={{
                  marginTop: 34,
                  display: "inline-flex",
                  alignItems: "center",
                  gap: 10,
                  padding: "12px 20px",
                  borderRadius: 9999,
                  backgroundColor: "#ecfdf5",
                  border: "1px solid #a7f3d0",
                  color: "#065f46",
                  fontSize: 17,
                  fontWeight: 700,
                }}
              >
                <CheckCircle2 size={20} color="#059669" />
                Вы на территории школы • Дистанция 17 м • Face ID OK
              </div>
            </motion.div>

            {/* Правая колонка: 2 смартфона */}
            <div style={{ position: "relative", width: 780, height: 860 }}>
              {/* Задний телефон: Android */}
              <motion.div
                style={{
                  position: "absolute",
                  right: 25,
                  top: 75 + floatPhone * 0.6,
                  opacity: androidSpring,
                  transform: `translateY(${interpolate(androidSpring, [0, 1], [110, 0])}px) rotate(4deg)`,
                }}
              >
                <PhoneFrame width={320} variant="android">
                  <MobileCheckinScreen platform="android" width={320} pulseFrame={frame} />
                </PhoneFrame>
              </motion.div>

              {/* Передний телефон: iPhone */}
              <motion.div
                style={{
                  position: "absolute",
                  left: 35,
                  top: 30 - floatPhone,
                  opacity: iphoneSpring,
                  transform: `translateY(${interpolate(iphoneSpring, [0, 1], [130, 0])}px) rotate(-2deg)`,
                  zIndex: 10,
                }}
              >
                <PhoneFrame width={345} variant="iphone">
                  <MobileCheckinScreen platform="iphone" width={345} pulseFrame={frame} />
                </PhoneFrame>
              </motion.div>
            </div>
          </div>
        </AbsoluteFill>
      )}

      {/* ПОДСЦЕНА 3B: 2x3 Bento-сетка фич на глубоком чёрном фоне (как 00:20–00:25 в референсе) */}
      {frame >= 134 && (
        <AbsoluteFill style={{ backgroundColor: "#030712", padding: "76px 96px", boxSizing: "border-box" }}>
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(3, 1fr)",
              gridTemplateRows: "repeat(2, 1fr)",
              gap: 24,
              width: "100%",
              height: "100%",
              position: "relative",
            }}
          >
            {/* Карточка 1: Градиентная синяя — Полигон на спутнике */}
            <motion.div
              style={{
                borderRadius: 24,
                padding: 32,
                background: "linear-gradient(135deg, #1e3a8a 0%, #2563eb 65%, #38bdf8 100%)",
                color: "#ffffff",
                display: "flex",
                flexDirection: "column",
                justifyContent: "space-between",
                boxShadow: "0 25px 60px rgba(37, 99, 235, 0.35)",
                opacity: cardSpring(0),
                transform: `translateY(${interpolate(cardSpring(0), [0, 1], [35, 0])}px) scale(${interpolate(cardSpring(0), [0, 1], [0.95, 1])})`,
              }}
            >
              <div>
                <div style={{ fontSize: 12, fontWeight: 700, letterSpacing: "0.1em", opacity: 0.85 }}>
                  ГЕОЗОНА НА СПУТНИКЕ
                </div>
                <div style={{ fontSize: 38, fontWeight: 800, marginTop: 8, letterSpacing: "-0.02em" }}>
                  4 / 5 / N углов
                </div>
              </div>
              <svg width="100%" height="145" viewBox="0 0 360 140" fill="none">
                <polygon
                  points="180,14 295,52 260,126 100,126 65,52"
                  fill="rgba(255,255,255,0.14)"
                  stroke="#ffffff"
                  strokeWidth="3.5"
                  strokeDasharray="650"
                  strokeDashoffset={650 * (1 - polyDraw)}
                />
                {[
                  [180, 14],
                  [295, 52],
                  [260, 126],
                  [100, 126],
                  [65, 52],
                ].map(([cx, cy], idx) => (
                  <circle key={idx} cx={cx} cy={cy} r={6 * polyDraw} fill="#ffffff" />
                ))}
              </svg>
              <div style={{ fontSize: 15, opacity: 0.92, fontWeight: 500 }}>
                Серверный Ray-Casting • защита от Mock Location
              </div>
            </motion.div>

            {/* Карточка 2: Белая — Excel / Word / Google Sheets импорт */}
            <motion.div
              style={{
                borderRadius: 24,
                padding: 32,
                backgroundColor: "#ffffff",
                color: "#0f172a",
                display: "flex",
                flexDirection: "column",
                justifyContent: "space-between",
                overflow: "hidden",
                opacity: cardSpring(1),
                transform: `translateY(${interpolate(cardSpring(1), [0, 1], [35, 0])}px) scale(${interpolate(cardSpring(1), [0, 1], [0.95, 1])})`,
              }}
            >
              <div>
                <div style={{ fontSize: 12, fontWeight: 700, letterSpacing: "0.1em", color: "#1d4ed8" }}>
                  МАССОВЫЙ ИМПОРТ
                </div>
                <div style={{ fontSize: 30, fontWeight: 800, marginTop: 8, letterSpacing: "-0.02em", display: "flex", alignItems: "center", gap: 10 }}>
                  <FileSpreadsheet size={28} color="#1d4ed8" />
                  Excel · Word · Sheets
                </div>
              </div>
              <ImportPreviewMini frame={bentoFrame} />
              <div style={{ fontSize: 14, color: "#475569", fontWeight: 500 }}>
                Авто-логины из одних имён и выгрузка паролей в .xlsx
              </div>
            </motion.div>

            {/* Карточка 3: Тёмная — Face ID & Отпечаток */}
            <motion.div
              style={{
                borderRadius: 24,
                padding: 32,
                backgroundColor: "#0f172a",
                border: "1px solid rgba(148, 163, 184, 0.18)",
                color: "#f8fafc",
                display: "flex",
                flexDirection: "column",
                justifyContent: "space-between",
                opacity: cardSpring(2),
                transform: `translateY(${interpolate(cardSpring(2), [0, 1], [35, 0])}px) scale(${interpolate(cardSpring(2), [0, 1], [0.95, 1])})`,
              }}
            >
              <div>
                <div style={{ fontSize: 12, fontWeight: 700, letterSpacing: "0.1em", color: "#60a5fa" }}>
                  БИОМЕТРИЯ И БЕЗОПАСНОСТЬ
                </div>
                <div style={{ fontSize: 34, fontWeight: 800, marginTop: 8 }}>Face ID &amp; Отпечаток</div>
              </div>
              <div
                style={{
                  alignSelf: "center",
                  width: 112,
                  height: 112,
                  borderRadius: 28,
                  background: "linear-gradient(135deg, rgba(37, 99, 235, 0.25), rgba(56, 189, 248, 0.12))",
                  border: "1px solid rgba(96, 165, 250, 0.45)",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                <Fingerprint size={58} color="#60a5fa" />
              </div>
              <div style={{ fontSize: 15, color: "#94a3b8" }}>
                iCloud Keychain • WebAuthn • Android Class 3
              </div>
            </motion.div>

            {/* Карточка 4: Интерактивное назначение ролей (курсор кликает на кадре 225!) */}
            <motion.div
              style={{
                borderRadius: 24,
                padding: 32,
                backgroundColor: "#0b1120",
                border: isAdminSelected ? "1px solid rgba(52, 211, 153, 0.45)" : "1px solid rgba(148, 163, 184, 0.18)",
                color: "#f8fafc",
                display: "flex",
                flexDirection: "column",
                justifyContent: "space-between",
                opacity: cardSpring(3),
                transform: `translateY(${interpolate(cardSpring(3), [0, 1], [35, 0])}px) scale(${interpolate(cardSpring(3), [0, 1], [0.95, 1])})`,
              }}
            >
              <div>
                <div style={{ fontSize: 12, fontWeight: 700, letterSpacing: "0.1em", color: "#38bdf8" }}>
                  УПРАВЛЕНИЕ ДОСТУПОМ
                </div>
                <div style={{ fontSize: 32, fontWeight: 800, marginTop: 8, display: "flex", alignItems: "center", gap: 10 }}>
                  <UserCheck size={28} color="#38bdf8" />
                  Роли в 1 клик
                </div>
              </div>

              {/* Переключатель Учитель -> Завуч */}
              <div
                style={{
                  alignSelf: "center",
                  padding: "14px 22px",
                  borderRadius: 9999,
                  backgroundColor: isAdminSelected ? "rgba(6, 78, 59, 0.65)" : "#1e293b",
                  border: isAdminSelected ? "1.5px solid #34d399" : "1.5px solid #475569",
                  display: "flex",
                  alignItems: "center",
                  gap: 14,
                  fontSize: 17,
                  fontWeight: 700,
                  color: isAdminSelected ? "#6ee7b7" : "#e2e8f0",
                }}
              >
                <span
                  style={{
                    width: 46,
                    height: 26,
                    borderRadius: 9999,
                    backgroundColor: isAdminSelected ? "#10b981" : "#475569",
                    position: "relative",
                    display: "inline-block",
                  }}
                >
                  <span
                    style={{
                      position: "absolute",
                      top: 3,
                      left: interpolate(roleToggleProgress, [0, 1], [3, 23]),
                      width: 20,
                      height: 20,
                      borderRadius: "9999px",
                      backgroundColor: "#ffffff",
                    }}
                  />
                </span>
                {isAdminSelected ? "РОЛЬ: ЗАВУЧ / АДМИН" : "РОЛЬ: УЧИТЕЛЬ"}
              </div>

              <div style={{ fontSize: 15, color: "#94a3b8" }}>
                Учитель · Завуч · Разработчик (Edge Function v7)
              </div>
            </motion.div>

            {/* Карточка 5: Консоль разработчика /dev и ПДн */}
            <motion.div
              style={{
                borderRadius: 24,
                padding: 32,
                backgroundColor: "#0f172a",
                border: "1px solid rgba(148, 163, 184, 0.18)",
                color: "#f8fafc",
                display: "flex",
                flexDirection: "column",
                justifyContent: "space-between",
                opacity: cardSpring(4),
                transform: `translateY(${interpolate(cardSpring(4), [0, 1], [35, 0])}px) scale(${interpolate(cardSpring(4), [0, 1], [0.95, 1])})`,
              }}
            >
              <div>
                <div style={{ fontSize: 12, fontWeight: 700, letterSpacing: "0.1em", color: "#a78bfa" }}>
                  ТЕЛЕМЕТРИЯ И ЗАЩИТА ПДН
                </div>
                <div style={{ fontSize: 32, fontWeight: 800, marginTop: 8, display: "flex", alignItems: "center", gap: 10 }}>
                  <Shield size={28} color="#a78bfa" />
                  Консоль /dev
                </div>
              </div>

              {/* Эквалайзер активности как в референсе 00:22 */}
              <div style={{ display: "flex", alignItems: "flex-end", justifyContent: "center", gap: 9, height: 110 }}>
                {[42, 74, 58, 96, 68, 108, 80, 54, 92, 62, 86, 48].map((baseH, i) => {
                  const wave = Math.sin(bentoFrame / 7 + i * 0.6) * 0.28 + 0.78;
                  return (
                    <div
                      key={i}
                      style={{
                        width: 12,
                        height: Math.round(baseH * wave),
                        borderRadius: 6,
                        background:
                          i % 3 === 0
                            ? "linear-gradient(180deg, #38bdf8, #2563eb)"
                            : "linear-gradient(180deg, #818cf8, #4f46e5)",
                      }}
                    />
                  );
                })}
              </div>

              <div style={{ fontSize: 15, color: "#94a3b8" }}>
                Маскировка email и автоматическая очистка токенов
              </div>
            </motion.div>

            {/* Карточка 6: Белая — Все платформы и автообновление APK */}
            <motion.div
              style={{
                borderRadius: 24,
                padding: 32,
                backgroundColor: "#ffffff",
                color: "#0f172a",
                display: "flex",
                flexDirection: "column",
                justifyContent: "space-between",
                opacity: cardSpring(5),
                transform: `translateY(${interpolate(cardSpring(5), [0, 1], [35, 0])}px) scale(${interpolate(cardSpring(5), [0, 1], [0.95, 1])})`,
              }}
            >
              <div>
                <div style={{ fontSize: 12, fontWeight: 700, letterSpacing: "0.1em", color: "#1d4ed8" }}>
                  ВСЕ ПЛАТФОРМЫ
                </div>
                <div style={{ fontSize: 32, fontWeight: 800, marginTop: 8, display: "flex", alignItems: "center", gap: 10 }}>
                  <Smartphone size={28} color="#1d4ed8" />
                  iPhone · Android · ПК
                </div>
              </div>

              <PlatformsPreviewMini />

              <div style={{ fontSize: 14, color: "#475569", fontWeight: 500 }}>
                Safari PWA • Android APK с автоуведомлением об обновлении
              </div>
            </motion.div>
          </div>

          {/* Курсор нажимает переключатель ролей в 4-й карточке */}
          <AnimatedCursor
            waypoints={[
              { frame: 185, x: 960, y: 360 },
              { frame: 218, x: 356, y: 742 },
            ]}
            clickFrames={[225]}
            fadeOutAt={265}
          />
        </AbsoluteFill>
      )}
    </AbsoluteFill>
  );
};
