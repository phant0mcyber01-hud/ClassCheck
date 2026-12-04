import React from "react";
import { interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion";

export interface CursorWaypoint {
  frame: number;
  x: number;
  y: number;
}

/**
 * Покадровый (frame-accurate) курсор с spring-инерцией и волной от клика.
 * Движется детерминированно по useCurrentFrame(), поэтому не расходится при рендере 60 FPS.
 */
export const AnimatedCursor: React.FC<{
  waypoints: CursorWaypoint[];
  clickFrames?: number[];
  inverseScale?: number;
  fadeOutAt?: number;
}> = ({ waypoints, clickFrames = [], inverseScale = 1, fadeOutAt }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  if (waypoints.length === 0) return null;

  let curX = waypoints[0].x;
  let curY = waypoints[0].y;

  for (let i = 1; i < waypoints.length; i++) {
    const prev = waypoints[i - 1];
    const next = waypoints[i];
    if (frame >= prev.frame) {
      const progress = spring({
        frame: frame - prev.frame,
        fps,
        config: { damping: 18, stiffness: 95, mass: 0.9 },
        durationInFrames: Math.max(12, next.frame - prev.frame),
      });
      // Лёгкая дуга (кривая Безье-эффект по дуге для естественного движения руки)
      const arcOffset = Math.sin(progress * Math.PI) * -18;
      curX += (next.x - prev.x) * progress;
      curY += (next.y - prev.y) * progress + arcOffset;
    }
  }

  // Пружинящее нажатие при клике
  let pressScale = 1;
  for (const cf of clickFrames) {
    if (frame >= cf - 2 && frame <= cf + 18) {
      const local = frame - cf;
      if (local < 0) {
        pressScale = Math.min(pressScale, 0.92);
      } else {
        const rebound = spring({
          frame: local,
          fps,
          config: { damping: 10, stiffness: 260, mass: 0.6 },
        });
        pressScale = Math.min(pressScale, interpolate(rebound, [0, 0.35, 1], [0.8, 0.86, 1]));
      }
    }
  }

  const enterOpacity = spring({
    frame: Math.max(0, frame - waypoints[0].frame),
    fps,
    config: { damping: 20, stiffness: 120 },
  });

  const exitOpacity =
    fadeOutAt !== undefined
      ? interpolate(frame, [fadeOutAt, fadeOutAt + 14], [1, 0], {
          extrapolateLeft: "clamp",
          extrapolateRight: "clamp",
        })
      : 1;

  const opacity = enterOpacity * exitOpacity;
  if (opacity <= 0.01) return null;

  return (
    <div
      style={{
        position: "absolute",
        left: 0,
        top: 0,
        pointerEvents: "none",
        zIndex: 80,
        opacity,
        transform: `translate3d(${curX}px, ${curY}px, 0) scale(${inverseScale})`,
        transformOrigin: "0 0",
      }}
    >
      {/* Волна (ripple) в точке клика */}
      {clickFrames.map((cf) => {
        if (frame < cf || frame > cf + 34) return null;
        const p = spring({
          frame: frame - cf,
          fps,
          config: { damping: 16, stiffness: 110 },
        });
        const ringScale = interpolate(p, [0, 1], [0.3, 2.3]);
        const ringOpacity = interpolate(frame - cf, [0, 8, 34], [0.85, 0.65, 0], {
          extrapolateLeft: "clamp",
          extrapolateRight: "clamp",
        });
        return (
          <div
            key={cf}
            style={{
              position: "absolute",
              left: -26,
              top: -26,
              width: 52,
              height: 52,
              borderRadius: "9999px",
              border: "2.5px solid #38bdf8",
              backgroundColor: "rgba(37, 99, 235, 0.18)",
              transform: `scale(${ringScale})`,
              opacity: ringOpacity,
            }}
          />
        );
      })}

      {/* Указатель курсора macOS-стиля */}
      <svg
        width="34"
        height="38"
        viewBox="0 0 28 32"
        fill="none"
        style={{
          transform: `scale(${pressScale})`,
          transformOrigin: "2px 2px",
          filter: "drop-shadow(0 6px 12px rgba(0, 0, 0, 0.45))",
        }}
      >
        <path
          d="M3 2.5L23.5 14.5L14.2 16.9L19.4 26.8L15.6 28.8L10.4 18.8L3.4 24.4V2.5Z"
          fill="#0f172a"
          stroke="#ffffff"
          strokeWidth="2.1"
          strokeLinejoin="round"
        />
      </svg>
    </div>
  );
};
