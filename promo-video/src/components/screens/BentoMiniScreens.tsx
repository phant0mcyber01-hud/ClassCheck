import React from "react";
import { interpolate } from "remotion";
import { ClipboardPaste, FileUp, Laptop, Link2, ShieldCheck, Smartphone, TabletSmartphone } from "lucide-react";

const IMPORT_ROWS = [
  { name: "Иванова М. П.", email: "ivanova@school.local", pass: "6Vs7DjbZJ9" },
  { name: "Петров А. С.", email: "petrov@school.local", pass: "CMGUT5BpTh" },
  { name: "Касымова А. Н.", email: "kasymova@school.local", pass: "9mn6LwxZTq" },
];

export const ImportPreviewMini: React.FC<{ frame?: number }> = ({ frame = 60 }) => {
  return (
    <div
      style={{
        height: 175,
        borderRadius: 12,
        border: "1px solid #cbd5e1",
        backgroundColor: "#f8fafc",
        padding: "10px 12px",
        boxSizing: "border-box",
        boxShadow: "0 10px 25px rgba(15, 23, 42, 0.08)",
        display: "flex",
        flexDirection: "column",
        justifyContent: "space-between",
      }}
    >
      {/* Табы источника */}
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(3, 1fr)",
          gap: 6,
          padding: 3,
          borderRadius: 8,
          backgroundColor: "#e2e8f0",
        }}
      >
        {[
          { label: "Файл", Icon: FileUp, active: false },
          { label: "Вставить", Icon: ClipboardPaste, active: true },
          { label: "Google Sheets", Icon: Link2, active: false },
        ].map(({ label, Icon, active }) => (
          <div
            key={label}
            style={{
              height: 24,
              borderRadius: 6,
              backgroundColor: active ? "#ffffff" : "transparent",
              boxShadow: active ? "0 1px 4px rgba(15, 23, 42, 0.1)" : "none",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              gap: 4,
              fontSize: 10.5,
              fontWeight: active ? 700 : 500,
              color: active ? "#1d4ed8" : "#475569",
            }}
          >
            <Icon size={11} color={active ? "#1d4ed8" : "#64748b"} />
            <span>{label}</span>
          </div>
        ))}
      </div>

      {/* 3 строки предпросмотра с плавным появлением */}
      <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
        {IMPORT_ROWS.map((row, idx) => {
          const rowOpacity = interpolate(frame, [10 + idx * 6, 22 + idx * 6], [0.2, 1], {
            extrapolateLeft: "clamp",
            extrapolateRight: "clamp",
          });
          return (
            <div
              key={row.email}
              style={{
                display: "grid",
                gridTemplateColumns: "1.1fr 1.35fr 0.9fr",
                alignItems: "center",
                gap: 6,
                padding: "6px 8px",
                borderRadius: 7,
                backgroundColor: "#ffffff",
                border: "1px solid #e2e8f0",
                opacity: rowOpacity,
              }}
            >
              <span style={{ fontSize: 10.5, fontWeight: 700, color: "#0f172a", whiteSpace: "nowrap" }}>
                {row.name}
              </span>
              <span style={{ fontSize: 10, color: "#475569", whiteSpace: "nowrap" }}>{row.email}</span>
              <span
                style={{
                  fontSize: 9.8,
                  fontWeight: 700,
                  color: "#1e40af",
                  backgroundColor: "#eff6ff",
                  border: "1px solid #bfdbfe",
                  borderRadius: 5,
                  padding: "2px 6px",
                  textAlign: "center",
                  fontFamily: "monospace",
                }}
              >
                {row.pass}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
};

export const PlatformsPreviewMini: React.FC = () => {
  const items = [
    {
      title: "Android APK + PWA",
      badge: "v1.4 Auto-Update",
      badgeBg: "#ecfdf5",
      badgeBorder: "#a7f3d0",
      badgeColor: "#047857",
      Icon: Smartphone,
      iconColor: "#1d4ed8",
    },
    {
      title: "iPhone и iPad",
      badge: "Face ID • Safari PWA",
      badgeBg: "#eff6ff",
      badgeBorder: "#bfdbfe",
      badgeColor: "#1d4ed8",
      Icon: TabletSmartphone,
      iconColor: "#2563eb",
    },
    {
      title: "ПК Windows / macOS",
      badge: "Web + Desktop",
      badgeBg: "#f1f5f9",
      badgeBorder: "#cbd5e1",
      badgeColor: "#334155",
      Icon: Laptop,
      iconColor: "#0f172a",
    },
  ];

  return (
    <div
      style={{
        height: 175,
        borderRadius: 12,
        border: "1px solid #cbd5e1",
        backgroundColor: "#f8fafc",
        padding: "10px 12px",
        boxSizing: "border-box",
        display: "flex",
        flexDirection: "column",
        justifyContent: "space-between",
      }}
    >
      {items.map(({ title, badge, badgeBg, badgeBorder, badgeColor, Icon, iconColor }) => (
        <div
          key={title}
          style={{
            height: 45,
            borderRadius: 9,
            backgroundColor: "#ffffff",
            border: "1px solid #e2e8f0",
            padding: "0 12px",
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
                borderRadius: 7,
                backgroundColor: "#eff6ff",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <Icon size={15} color={iconColor} />
            </div>
            <span style={{ fontSize: 12.5, fontWeight: 700, color: "#0f172a" }}>{title}</span>
          </div>

          <span
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: 4,
              padding: "4px 9px",
              borderRadius: 9999,
              backgroundColor: badgeBg,
              border: `1px solid ${badgeBorder}`,
              color: badgeColor,
              fontSize: 10.5,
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
