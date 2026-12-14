import React from "react";
import {
  Calendar,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  FileSpreadsheet,
  Lock,
  Printer,
  ShieldCheck,
} from "lucide-react";
import { YaZdesLogo } from "./SharedSidebar";

const REPORT_ROWS = [
  { name: "Дилноза Каримова", days: "5 / 5", pct: "100%", avg: "07:56", late: "0", status: "Без замечаний", ok: true },
  { name: "Эльёр Мирзаев", days: "5 / 5", pct: "100%", avg: "08:02", late: "0", status: "Без замечаний", ok: true },
  { name: "Петров Алексей", days: "5 / 5", pct: "100%", avg: "08:16", late: "1", status: "Иногда опаздывает", ok: false },
  { name: "Волкова Ольга", days: "4 / 5", pct: "80%", avg: "08:04", late: "0", status: "Заявка (уваж.)", ok: true },
];

export const TimesheetScreen: React.FC<{
  scale?: number;
  excelClicked?: boolean;
}> = ({ scale = 1, excelClicked = false }) => {
  return (
    <div
      style={{
        width: 1320 * scale,
        height: 825 * scale,
        overflow: "hidden",
        position: "relative",
      }}
    >
      <div
        style={{
          width: 1320,
          height: 825,
          transform: scale !== 1 ? `scale(${scale})` : undefined,
          transformOrigin: "top left",
          background:
            "linear-gradient(180deg, #2A57EC 0px, #3D6EF5 225px, #9DB6FA 310px, #EAF0FE 370px, #FFFFFF 435px)",
          color: "#111318",
          padding: "20px 32px 24px",
          boxSizing: "border-box",
          display: "flex",
          flexDirection: "column",
          gap: 18,
          fontFamily: '"Onest", "Segoe UI", -apple-system, BlinkMacSystemFont, Roboto, sans-serif',
        }}
      >
        {/* Верхний бар роли ЗАВУЧ (строго «Отчёты»!) */}
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            height: 52,
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: 11 }}>
            <YaZdesLogo size={40} />
            <div>
              <div style={{ fontSize: 19, fontWeight: 700, color: "#ffffff", lineHeight: 1.15 }}>Я Здесь</div>
              <div style={{ fontSize: 12, color: "#DCE5FF", marginTop: 1 }}>НОУ «Новое Поколение»</div>
            </div>
          </div>

          <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
            <div
              style={{
                padding: 4,
                borderRadius: 9999,
                backgroundColor: "rgba(255, 255, 255, 0.16)",
                border: "1px solid rgba(255, 255, 255, 0.2)",
              }}
            >
              <div
                style={{
                  height: 36,
                  padding: "0 20px",
                  borderRadius: 9999,
                  backgroundColor: "#ffffff",
                  color: "#111318",
                  display: "flex",
                  alignItems: "center",
                  fontSize: 14,
                  fontWeight: 700,
                }}
              >
                Отчёты
              </div>
            </div>

            <span
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: 6,
                padding: "7px 14px",
                borderRadius: 9999,
                backgroundColor: "rgba(17, 19, 24, 0.35)",
                border: "1px solid rgba(255, 255, 255, 0.25)",
                color: "#DCE5FF",
                fontSize: 12.5,
                fontWeight: 600,
              }}
            >
              <Lock size={13} color="#7CF0A8" />
              Роль Завуч • Только просмотр и экспорт
            </span>
          </div>

          <div
            style={{
              width: 40,
              height: 40,
              borderRadius: "9999px",
              backgroundColor: "rgba(255, 255, 255, 0.22)",
              border: "2px solid rgba(255, 255, 255, 0.65)",
              color: "#ffffff",
              fontSize: 13.5,
              fontWeight: 700,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            ДЗ
          </div>
        </div>

        {/* Заголовок + фильтры периода + кнопка Excel */}
        <div style={{ display: "flex", alignItems: "flex-end", justifyContent: "space-between", marginTop: 4 }}>
          <div>
            <div style={{ fontSize: 30, fontWeight: 700, color: "#ffffff", letterSpacing: "-0.025em" }}>
              Отчёты и табель
            </div>
            <div style={{ display: "flex", alignItems: "center", gap: 10, marginTop: 10 }}>
              <div
                style={{
                  display: "flex",
                  gap: 4,
                  padding: 4,
                  borderRadius: 9999,
                  backgroundColor: "rgba(255, 255, 255, 0.16)",
                }}
              >
                {["День", "Неделя", "Месяц"].map((p, idx) => (
                  <span
                    key={p}
                    style={{
                      padding: "6px 15px",
                      borderRadius: 9999,
                      backgroundColor: idx === 1 ? "#ffffff" : "transparent",
                      color: idx === 1 ? "#111318" : "#ffffff",
                      fontSize: 13.5,
                      fontWeight: 600,
                    }}
                  >
                    {p}
                  </span>
                ))}
              </div>
              <div
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: 8,
                  padding: "7px 14px",
                  borderRadius: 9999,
                  backgroundColor: "rgba(255,255,255,0.16)",
                  color: "#ffffff",
                  fontSize: 13.5,
                  fontWeight: 600,
                }}
              >
                <ChevronLeft size={15} />
                <Calendar size={14} />
                <span>14 – 18 дек.</span>
                <ChevronRight size={15} />
              </div>
            </div>
          </div>

          <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
            <div
              style={{
                width: 176,
                height: 44,
                borderRadius: 14,
                backgroundColor: excelClicked ? "#1F9D5B" : "#ffffff",
                color: excelClicked ? "#ffffff" : "#111318",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                gap: 8,
                fontSize: 14,
                fontWeight: 700,
                boxShadow: "0 10px 24px rgba(16, 35, 120, 0.22)",
              }}
            >
              <FileSpreadsheet size={17} color={excelClicked ? "#ffffff" : "#1F9D5B"} />
              <span>{excelClicked ? "Скачано (.xlsx)" : "Скачать Excel"}</span>
            </div>
            <div
              style={{
                height: 44,
                padding: "0 16px",
                borderRadius: 14,
                backgroundColor: "rgba(255, 255, 255, 0.2)",
                border: "1px solid rgba(255, 255, 255, 0.3)",
                color: "#ffffff",
                display: "flex",
                alignItems: "center",
                gap: 7,
                fontSize: 14,
                fontWeight: 600,
              }}
            >
              <Printer size={16} />
              <span>Печать / PDF</span>
            </div>
          </div>
        </div>

        {/* 4 KPI карточки */}
        <div style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: 16 }}>
          {[
            { label: "Посещаемость", val: "96%", note: "5 раб. дн." },
            { label: "Опоздания", val: "1", note: "у 1 учителя" },
            { label: "Пропуски", val: "1", note: "уважит. причина" },
            { label: "Средний приход", val: "08:02", note: "начало в 08:10" },
          ].map((k) => (
            <div
              key={k.label}
              style={{
                borderRadius: 22,
                padding: "18px 20px",
                backgroundColor: "#ffffff",
                border: "1px solid #EEF0F4",
                boxShadow: "0 10px 28px rgba(16, 24, 48, 0.08)",
              }}
            >
              <div style={{ fontSize: 13.5, color: "#5A606C", fontWeight: 500 }}>{k.label}</div>
              <div style={{ fontSize: 34, fontWeight: 700, color: "#111318", marginTop: 6, lineHeight: 1 }}>
                {k.val}
              </div>
              <div style={{ fontSize: 12.5, color: "#5A606C", marginTop: 8 }}>{k.note}</div>
            </div>
          ))}
        </div>

        {/* Сводная таблица по учителям */}
        <div
          style={{
            flex: 1,
            borderRadius: 24,
            backgroundColor: "#ffffff",
            border: "1px solid #EEF0F4",
            boxShadow: "0 12px 32px rgba(16, 24, 48, 0.07)",
            overflow: "hidden",
            display: "flex",
            flexDirection: "column",
          }}
        >
          <div
            style={{
              padding: "15px 22px",
              borderBottom: "1px solid #EEF0F4",
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
            }}
          >
            <div style={{ fontSize: 17, fontWeight: 700 }}>Сводка по учителям</div>
            <div style={{ display: "flex", alignItems: "center", gap: 6, fontSize: 12.5, fontWeight: 600, color: "#14532D" }}>
              <ShieldCheck size={15} color="#1F9D5B" />
              <span>Данные сверены по камере и GPS</span>
            </div>
          </div>

          <div
            style={{
              display: "grid",
              gridTemplateColumns: "2fr 1fr 1fr 1fr 1fr 1.2fr",
              padding: "11px 22px",
              backgroundColor: "#F5F7FB",
              borderBottom: "1px solid #EEF0F4",
              fontSize: 12,
              fontWeight: 600,
              color: "#5A606C",
            }}
          >
            <div>Сотрудник</div>
            <div>Смен</div>
            <div>Посещаемость</div>
            <div>Сред. приход</div>
            <div>Опозданий</div>
            <div>Итог</div>
          </div>

          <div style={{ flex: 1, display: "flex", flexDirection: "column" }}>
            {REPORT_ROWS.map((r, i) => (
              <div
                key={r.name}
                style={{
                  flex: 1,
                  display: "grid",
                  gridTemplateColumns: "2fr 1fr 1fr 1fr 1fr 1.2fr",
                  alignItems: "center",
                  padding: "0 22px",
                  borderBottom: i < REPORT_ROWS.length - 1 ? "1px solid #EEF0F4" : "none",
                  fontSize: 14,
                }}
              >
                <div style={{ fontWeight: 600, color: "#111318" }}>{r.name}</div>
                <div>{r.days}</div>
                <div style={{ fontWeight: 700, color: "#2D5BEF" }}>{r.pct}</div>
                <div style={{ fontVariantNumeric: "tabular-nums" }}>{r.avg}</div>
                <div>{r.late}</div>
                <div>
                  <span
                    style={{
                      display: "inline-flex",
                      alignItems: "center",
                      gap: 5,
                      padding: "4px 10px",
                      borderRadius: 9999,
                      backgroundColor: r.ok ? "#EAF6EF" : "#FFF4E0",
                      color: r.ok ? "#14532D" : "#7A4A00",
                      fontSize: 12,
                      fontWeight: 700,
                    }}
                  >
                    {r.ok ? <CheckCircle2 size={12} color="#1F9D5B" /> : <Clock size={12} color="#D97706" />}
                    {r.status}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
