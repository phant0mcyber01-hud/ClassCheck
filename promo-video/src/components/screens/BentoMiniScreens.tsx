import React from "react";
import { interpolate } from "remotion";
import { Calendar, CheckCircle2, Clock, Laptop, ShieldCheck, Smartphone, TabletSmartphone } from "lucide-react";

const NOTICE_ROWS = [
  { name: "Петров А. С.", type: "Опоздаю · +15 мин", badge: "Пробки", statusBg: "#FFF4E0", statusColor: "#7A4A00" },
  { name: "Волкова О. А.", type: "Не приду · Сегодня", badge: "По болезни", statusBg: "#EEF2FE", statusColor: "#2D5BEF" },
  { name: "Иванова М. П.", type: "Ручной GPS · 08:04", badge: "Одобрено", statusBg: "#EAF6EF", statusColor: "#14532D" },
];

export const RequestsPreviewMini: React.FC<{ frame?: number }> = ({ frame = 60 }) => {
  return (
    <div
      style={{
        height: 176,
        borderRadius: 16,
        border: "1px solid #EEF0F4",
        backgroundColor: "#F5F7FB",
        padding: "10px 12px",
        boxSizing: "border-box",
        display: "flex",
        flexDirection: "column",
        justifyContent: "space-between",
      }}
    >
      {/* Мини-переключатель экрана «Предупредить школу» */}
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "1fr 1fr",
          gap: 6,
          padding: 3,
          borderRadius: 10,
          backgroundColor: "#E4E7EE",
        }}
      >
        <div
          style={{
            height: 24,
            borderRadius: 8,
            backgroundColor: "#2D5BEF",
            color: "#ffffff",
            fontSize: 11,
            fontWeight: 600,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            gap: 5,
          }}
        >
          <Calendar size={11} color="#ffffff" />
          <span>Не приду</span>
        </div>
        <div
          style={{
            height: 24,
            borderRadius: 8,
            backgroundColor: "#ffffff",
            color: "#111318",
            fontSize: 11,
            fontWeight: 600,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            gap: 5,
          }}
        >
          <Clock size={11} color="#2D5BEF" />
          <span>Приду позже</span>
        </div>
      </div>

      {/* 3 живые заявки */}
      <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
        {NOTICE_ROWS.map((row, idx) => {
          const rowOpacity = interpolate(frame, [10 + idx * 6, 22 + idx * 6], [0.25, 1], {
            extrapolateLeft: "clamp",
            extrapolateRight: "clamp",
          });
          return (
            <div
              key={row.name}
              style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                padding: "6px 9px",
                borderRadius: 10,
                backgroundColor: "#ffffff",
                border: "1px solid #EEF0F4",
                opacity: rowOpacity,
              }}
            >
              <div>
                <div style={{ fontSize: 11, fontWeight: 700, color: "#111318" }}>{row.name}</div>
                <div style={{ fontSize: 10, color: "#5A606C" }}>{row.type}</div>
              </div>
              <span
                style={{
                  fontSize: 10,
                  fontWeight: 700,
                  backgroundColor: row.statusBg,
                  color: row.statusColor,
                  borderRadius: 9999,
                  padding: "3px 8px",
                  display: "inline-flex",
                  alignItems: "center",
                  gap: 4,
                }}
              >
                <CheckCircle2 size={10} color={row.statusColor} />
                {row.badge}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
};

export const ImportPreviewMini = RequestsPreviewMini;

export const PlatformsPreviewMini: React.FC = () => {
  const items = [
    {
      title: "iPhone Safari PWA",
      badge: "Камера + Safe-Area",
      badgeBg: "#EEF2FE",
      badgeColor: "#2D5BEF",
      Icon: TabletSmartphone,
      iconColor: "#2D5BEF",
    },
    {
      title: "Android Chrome & APK",
      badge: "GPS + Автосверка",
      badgeBg: "#EAF6EF",
      badgeColor: "#14532D",
      Icon: Smartphone,
      iconColor: "#1F9D5B",
    },
    {
      title: "ПК Завуч / Разработчик",
      badge: "Excel · PDF · Филиалы",
      badgeBg: "#F1F2F5",
      badgeColor: "#111318",
      Icon: Laptop,
      iconColor: "#111318",
    },
  ];

  return (
    <div
      style={{
        height: 176,
        borderRadius: 16,
        border: "1px solid #EEF0F4",
        backgroundColor: "#F5F7FB",
        padding: "10px 12px",
        boxSizing: "border-box",
        display: "flex",
        flexDirection: "column",
        justifyContent: "space-between",
      }}
    >
      {items.map(({ title, badge, badgeBg, badgeColor, Icon, iconColor }) => (
        <div
          key={title}
          style={{
            height: 46,
            borderRadius: 11,
            backgroundColor: "#ffffff",
            border: "1px solid #EEF0F4",
            padding: "0 11px",
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: 9 }}>
            <div
              style={{
                width: 28,
                height: 28,
                borderRadius: 8,
                backgroundColor: "#EEF2FE",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <Icon size={15} color={iconColor} />
            </div>
            <span style={{ fontSize: 12, fontWeight: 700, color: "#111318" }}>{title}</span>
          </div>

          <span
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: 4,
              padding: "4px 9px",
              borderRadius: 9999,
              backgroundColor: badgeBg,
              color: badgeColor,
              fontSize: 10,
              fontWeight: 700,
            }}
          >
            <ShieldCheck size={11} color={badgeColor} />
            {badge}
          </span>
        </div>
      ))}
    </div>
  );
};
