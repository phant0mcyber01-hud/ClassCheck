import React from "react";
import { motion } from "framer-motion";
import {
  CalendarClock,
  CheckCircle2,
  FileSpreadsheet,
  ScanFace,
  Smartphone,
  UserCheck,
} from "lucide-react";
import { AbsoluteFill, interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion";
import { AnimatedCursor } from "../components/Cursor";
import { GlowBackdrop, PhoneFrame } from "../components/DeviceFrames";
import { PlatformsPreviewMini, RequestsPreviewMini } from "../components/screens/BentoMiniScreens";
import { MobileCheckinScreen } from "../components/screens/MobileCheckinScreen";
import { YaZdesLogo } from "../components/screens/SharedSidebar";

/**
 * Сцена 3 (10–15с / локально 0–300f):
 * 0–138f  : Светлый студийный экран с 2 смартфонами: Сканер лица (03-face-scan) + Успешная отметка (05-check-in-success)
 * 135–300f: Обновлённая 2×3 Bento-сетка фич «Я Здесь» с переключением роли RBAC курсором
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

  // Интерактивное переключение роли в 4-й карточке на локальном кадре 225 (глобально 825)
  const roleToggleProgress = spring({
    frame: Math.max(0, frame - 225),
    fps,
    config: { damping: 15, stiffness: 160 },
  });
  const isAdminSelected = frame >= 225;

  // Анимация SVG-геозон (основной корпус + филиал)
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
      {/* ПОДСЦЕНА 3A: Сканер лица + Успешная отметка на двух смартфонах */}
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
              padding: "0 120px",
              boxSizing: "border-box",
            }}
          >
            {/* Левая колонка */}
            <motion.div
              style={{
                width: 730,
                opacity: textSpring,
                transform: `translateY(${interpolate(textSpring, [0, 1], [36, 0])}px)`,
              }}
            >
              <div
                style={{
                  fontSize: 15,
                  fontWeight: 700,
                  letterSpacing: "0.12em",
                  color: "#2D5BEF",
                  marginBottom: 16,
                }}
              >
                КАМЕРА + РАСПОЗНАВАНИЕ ЛИЦА • IPHONE И ANDROID
              </div>
              <div
                style={{
                  fontSize: 70,
                  fontWeight: 800,
                  letterSpacing: "-0.035em",
                  lineHeight: 1.05,
                  color: "#111318",
                }}
              >
                Лицо + GPS — <span style={{ color: "#2D5BEF" }}>за 2 секунды.</span>
              </div>
              <div
                style={{
                  marginTop: 22,
                  fontSize: 24,
                  lineHeight: 1.45,
                  color: "#4A5060",
                  fontWeight: 500,
                }}
              >
                Сверка по фронтальной камере (128-мерный вектор), 2 живых кадра против подмены фото, мгновенный старт без
                зависаний и сбоев на iPhone.
              </div>

              <div
                style={{
                  marginTop: 34,
                  display: "inline-flex",
                  alignItems: "center",
                  gap: 10,
                  padding: "12px 22px",
                  borderRadius: 9999,
                  backgroundColor: "#EAF6EF",
                  border: "1px solid #A7F3D0",
                  color: "#14532D",
                  fontSize: 17,
                  fontWeight: 700,
                }}
              >
                <CheckCircle2 size={20} color="#1F9D5B" />
                Корпус Б (14 м) • Лицо подтверждено: 98%
              </div>
            </motion.div>

            {/* Правая колонка: 2 смартфона нового UI */}
            <div style={{ position: "relative", width: 780, height: 860 }}>
              {/* Задний телефон: Экран успеха 05-check-in-success */}
              <motion.div
                style={{
                  position: "absolute",
                  right: 20,
                  top: 72 + floatPhone * 0.6,
                  opacity: androidSpring,
                  transform: `translateY(${interpolate(androidSpring, [0, 1], [110, 0])}px) rotate(4deg)`,
                }}
              >
                <PhoneFrame width={320} variant="android">
                  <MobileCheckinScreen
                    platform="android"
                    width={320}
                    pulseFrame={frame}
                    variant="success"
                  />
                </PhoneFrame>
              </motion.div>

              {/* Передний телефон: Живой сканер лица 03-face-scan */}
              <motion.div
                style={{
                  position: "absolute",
                  left: 35,
                  top: 26 - floatPhone,
                  opacity: iphoneSpring,
                  transform: `translateY(${interpolate(iphoneSpring, [0, 1], [130, 0])}px) rotate(-2deg)`,
                  zIndex: 10,
                }}
              >
                <PhoneFrame width={345} variant="iphone">
                  <MobileCheckinScreen
                    platform="iphone"
                    width={345}
                    pulseFrame={frame}
                    variant="face-scan"
                  />
                </PhoneFrame>
              </motion.div>
            </div>
          </div>
        </AbsoluteFill>
      )}

      {/* ПОДСЦЕНА 3B: Обновлённая 2×3 Bento-сетка фич «Я Здесь» */}
      {frame >= 134 && (
        <AbsoluteFill style={{ backgroundColor: "#040814", padding: "76px 96px", boxSizing: "border-box" }}>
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
            {/* Карточка 1: Градиентная синяя ClassGate — Филиалы и контуры */}
            <motion.div
              style={{
                borderRadius: 26,
                padding: 30,
                background: "linear-gradient(145deg, #1E42BD 0%, #2A57EC 58%, #3D6EF5 100%)",
                color: "#ffffff",
                display: "flex",
                flexDirection: "column",
                justifyContent: "space-between",
                boxShadow: "0 25px 60px rgba(42, 87, 236, 0.38)",
                opacity: cardSpring(0),
                transform: `translateY(${interpolate(cardSpring(0), [0, 1], [35, 0])}px) scale(${interpolate(cardSpring(0), [0, 1], [0.95, 1])})`,
              }}
            >
              <div>
                <div style={{ fontSize: 12, fontWeight: 700, letterSpacing: "0.1em", color: "#DCE5FF" }}>
                  МУЛЬТИ-ГЕОЗОНА И ФИЛИАЛЫ
                </div>
                <div style={{ fontSize: 36, fontWeight: 700, marginTop: 8, letterSpacing: "-0.02em" }}>
                  Корпуса и контуры
                </div>
              </div>
              <svg width="100%" height="145" viewBox="0 0 360 140" fill="none">
                {/* Основной полигон */}
                <polygon
                  points="115,18 202,48 176,120 64,120 38,48"
                  fill="rgba(255,255,255,0.16)"
                  stroke="#ffffff"
                  strokeWidth="3"
                  strokeDasharray="520"
                  strokeDashoffset={520 * (1 - polyDraw)}
                />
                {[
                  [115, 18],
                  [202, 48],
                  [176, 120],
                  [64, 120],
                  [38, 48],
                ].map(([cx, cy], idx) => (
                  <circle key={idx} cx={cx} cy={cy} r={5.5 * polyDraw} fill="#ffffff" />
                ))}
                {/* Филиал №2 */}
                <circle
                  cx="282"
                  cy="74"
                  r={46 * polyDraw}
                  fill="rgba(124, 240, 168, 0.18)"
                  stroke="#7CF0A8"
                  strokeWidth="2.8"
                  strokeDasharray="7 5"
                />
                <circle cx="282" cy="74" r={6 * polyDraw} fill="#7CF0A8" />
              </svg>
              <div style={{ fontSize: 15, color: "#DCE5FF", fontWeight: 500 }}>
                Основная школа + филиалы №2..N • Защита от Mock GPS
              </div>
            </motion.div>

            {/* Карточка 2: Белая — Предупредить школу и опоздания */}
            <motion.div
              style={{
                borderRadius: 26,
                padding: 30,
                backgroundColor: "#ffffff",
                color: "#111318",
                display: "flex",
                flexDirection: "column",
                justifyContent: "space-between",
                overflow: "hidden",
                opacity: cardSpring(1),
                transform: `translateY(${interpolate(cardSpring(1), [0, 1], [35, 0])}px) scale(${interpolate(cardSpring(1), [0, 1], [0.95, 1])})`,
              }}
            >
              <div>
                <div style={{ fontSize: 12, fontWeight: 700, letterSpacing: "0.1em", color: "#2D5BEF" }}>
                  ЗАЯВКИ И УВЕДОМЛЕНИЯ
                </div>
                <div style={{ fontSize: 30, fontWeight: 700, marginTop: 8, letterSpacing: "-0.02em", display: "flex", alignItems: "center", gap: 10 }}>
                  <CalendarClock size={28} color="#2D5BEF" />
                  Предупредить школу
                </div>
              </div>
              <RequestsPreviewMini frame={bentoFrame} />
              <div style={{ fontSize: 14, color: "#5A606C", fontWeight: 500 }}>
                Причина опоздания, отгул и ручная отметка при сбое GPS
              </div>
            </motion.div>

            {/* Карточка 3: Тёмная — Камера + 128-D Распознавание */}
            <motion.div
              style={{
                borderRadius: 26,
                padding: 30,
                backgroundColor: "#0E172C",
                border: "1px solid #1E2D4F",
                color: "#ffffff",
                display: "flex",
                flexDirection: "column",
                justifyContent: "space-between",
                opacity: cardSpring(2),
                transform: `translateY(${interpolate(cardSpring(2), [0, 1], [35, 0])}px) scale(${interpolate(cardSpring(2), [0, 1], [0.95, 1])})`,
              }}
            >
              <div>
                <div style={{ fontSize: 12, fontWeight: 700, letterSpacing: "0.1em", color: "#60A5FA" }}>
                  СВЕРКА ЛИЦА ПО КАМЕРЕ
                </div>
                <div style={{ fontSize: 32, fontWeight: 700, marginTop: 8, display: "flex", alignItems: "center", gap: 10 }}>
                  <ScanFace size={28} color="#60A5FA" />
                  Вектор 128-D
                </div>
              </div>
              <div
                style={{
                  alignSelf: "center",
                  display: "flex",
                  alignItems: "center",
                  gap: 18,
                }}
              >
                <YaZdesLogo size={96} inverted />
                <div style={{ display: "flex", flexDirection: "column", gap: 7 }}>
                  <span
                    style={{
                      padding: "6px 12px",
                      borderRadius: 9999,
                      backgroundColor: "rgba(31, 157, 91, 0.22)",
                      border: "1px solid rgba(52, 211, 153, 0.45)",
                      color: "#6EE7B7",
                      fontSize: 13,
                      fontWeight: 700,
                    }}
                  >
                    ✓ 2 живых кадра
                  </span>
                  <span
                    style={{
                      padding: "6px 12px",
                      borderRadius: 9999,
                      backgroundColor: "rgba(45, 91, 239, 0.24)",
                      border: "1px solid rgba(96, 165, 250, 0.45)",
                      color: "#93C5FD",
                      fontSize: 13,
                      fontWeight: 700,
                    }}
                  >
                    ⚡ Предзагрузка моделей
                  </span>
                </div>
              </div>
              <div style={{ fontSize: 14.5, color: "#94A3B8" }}>
                Мгновенный старт на iOS Safari • Без хранения фото
              </div>
            </motion.div>

            {/* Карточка 4: Интерактивное разделение ролей RBAC (клик на 225f!) */}
            <motion.div
              style={{
                borderRadius: 26,
                padding: 30,
                backgroundColor: "#0B1122",
                border: isAdminSelected ? "1.5px solid #34D399" : "1px solid #1E2D4F",
                color: "#ffffff",
                display: "flex",
                flexDirection: "column",
                justifyContent: "space-between",
                opacity: cardSpring(3),
                transform: `translateY(${interpolate(cardSpring(3), [0, 1], [35, 0])}px) scale(${interpolate(cardSpring(3), [0, 1], [0.95, 1])})`,
              }}
            >
              <div>
                <div style={{ fontSize: 12, fontWeight: 700, letterSpacing: "0.1em", color: "#60A5FA" }}>
                  РАЗГРАНИЧЕНИЕ ПРАВ (RBAC)
                </div>
                <div style={{ fontSize: 32, fontWeight: 700, marginTop: 8, display: "flex", alignItems: "center", gap: 10 }}>
                  <UserCheck size={28} color="#60A5FA" />
                  3 уровня доступа
                </div>
              </div>

              <div
                style={{
                  alignSelf: "center",
                  padding: "13px 20px",
                  borderRadius: 9999,
                  backgroundColor: isAdminSelected ? "rgba(6, 78, 59, 0.65)" : "#15213D",
                  border: isAdminSelected ? "1.5px solid #34D399" : "1.5px solid #3B5387",
                  display: "flex",
                  alignItems: "center",
                  gap: 13,
                  fontSize: 16,
                  fontWeight: 700,
                  color: isAdminSelected ? "#6EE7B7" : "#E2E8F0",
                }}
              >
                <span
                  style={{
                    width: 46,
                    height: 26,
                    borderRadius: 9999,
                    backgroundColor: isAdminSelected ? "#1F9D5B" : "#475569",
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
                {isAdminSelected ? "ЗАВУЧ: ТОЛЬКО ОТЧЁТЫ" : "УЧИТЕЛЬ: ОТМЕТКА"}
              </div>

              <div style={{ fontSize: 14.5, color: "#94A3B8" }}>
                Учитель · Завуч (Отчёты) · Разработчик (Полный доступ)
              </div>
            </motion.div>

            {/* Карточка 5: Отчёты, Excel, PDF и Паспорт проекта */}
            <motion.div
              style={{
                borderRadius: 26,
                padding: 30,
                backgroundColor: "#0E172C",
                border: "1px solid #1E2D4F",
                color: "#ffffff",
                display: "flex",
                flexDirection: "column",
                justifyContent: "space-between",
                opacity: cardSpring(4),
                transform: `translateY(${interpolate(cardSpring(4), [0, 1], [35, 0])}px) scale(${interpolate(cardSpring(4), [0, 1], [0.95, 1])})`,
              }}
            >
              <div>
                <div style={{ fontSize: 12, fontWeight: 700, letterSpacing: "0.1em", color: "#7CF0A8" }}>
                  АНАЛИТИКА И ДОКУМЕНТЫ
                </div>
                <div style={{ fontSize: 32, fontWeight: 700, marginTop: 8, display: "flex", alignItems: "center", gap: 10 }}>
                  <FileSpreadsheet size={28} color="#34D399" />
                  Табель, Excel и PDF
                </div>
              </div>

              {/* Живой график посещаемости */}
              <div style={{ display: "flex", alignItems: "flex-end", justifyContent: "center", gap: 10, height: 112 }}>
                {[56, 82, 68, 98, 76, 108, 88, 64, 96, 72, 92, 60].map((baseH, i) => {
                  const wave = Math.sin(bentoFrame / 7 + i * 0.6) * 0.25 + 0.8;
                  return (
                    <div
                      key={i}
                      style={{
                        width: 12,
                        height: Math.round(baseH * wave),
                        borderRadius: 6,
                        background:
                          i % 3 === 0
                            ? "linear-gradient(180deg, #7CF0A8, #1F9D5B)"
                            : "linear-gradient(180deg, #60A5FA, #2D5BEF)",
                      }}
                    />
                  );
                })}
              </div>

              <div style={{ fontSize: 14.5, color: "#94A3B8" }}>
                Выгрузка .xlsx • Печать ведомостей • Паспорт проекта PDF
              </div>
            </motion.div>

            {/* Карточка 6: Белая — Все платформы */}
            <motion.div
              style={{
                borderRadius: 26,
                padding: 30,
                backgroundColor: "#ffffff",
                color: "#111318",
                display: "flex",
                flexDirection: "column",
                justifyContent: "space-between",
                opacity: cardSpring(5),
                transform: `translateY(${interpolate(cardSpring(5), [0, 1], [35, 0])}px) scale(${interpolate(cardSpring(5), [0, 1], [0.95, 1])})`,
              }}
            >
              <div>
                <div style={{ fontSize: 12, fontWeight: 700, letterSpacing: "0.1em", color: "#2D5BEF" }}>
                  ВСЕ ПЛАТФОРМЫ
                </div>
                <div style={{ fontSize: 32, fontWeight: 700, marginTop: 8, display: "flex", alignItems: "center", gap: 10 }}>
                  <Smartphone size={28} color="#2D5BEF" />
                  iPhone · Android · ПК
                </div>
              </div>

              <PlatformsPreviewMini />

              <div style={{ fontSize: 14, color: "#5A606C", fontWeight: 500 }}>
                Установка на экран Домой без App Store и Google Play
              </div>
            </motion.div>
          </div>

          {/* Курсор нажимает переключатель ролей в 4-й карточке */}
          <AnimatedCursor
            waypoints={[
              { frame: 185, x: 960, y: 360 },
              { frame: 218, x: 356, y: 778 },
            ]}
            clickFrames={[225]}
            fadeOutAt={265}
          />
        </AbsoluteFill>
      )}
    </AbsoluteFill>
  );
};
