import { useState } from "react";
import { Link } from "react-router-dom";
import { motion } from "framer-motion";
import {
  Activity,
  ArrowLeft,
  CalendarRange,
  Check,
  CheckCheck,
  CheckCircle2,
  ClipboardList,
  Clock,
  Edit3,
  FileSpreadsheet,
  Fingerprint,
  LogIn,
  LogOut,
  MapPin,
  Monitor,
  Radio,
  Settings,
  ShieldCheck,
  Smartphone,
  Sparkles,
  UserX,
  Users,
} from "lucide-react";
import {
  Avatar,
  DESIGN_VARIANTS,
  cn,
  useDesignVariant,
  type DesignVariant,
} from "../components/ui";
import { useAuth } from "../auth";

const DEMO_TEACHERS = [
  { name: "Каримова Дилноза Анваровна", role: "teacher" as const, status: "in_school" as const, inTime: "07:54", outTime: "—" },
  { name: "Рахимов Фарход Бахтиёрович", role: "admin" as const, status: "in_school" as const, inTime: "07:48", outTime: "—" },
  { name: "Усманова Малика Шухратовна", role: "teacher" as const, status: "late" as const, inTime: "08:19", outTime: "—" },
  { name: "Турсунов Шерзод Рустамович", role: "teacher" as const, status: "finished" as const, inTime: "08:02", outTime: "15:10" },
  { name: "Абдуллаева Нигора Камиловна", role: "teacher" as const, status: "absent" as const, inTime: "—", outTime: "—" },
];

const DEMO_TIMESHEET = [
  { name: "Каримова Дилноза", days: ["7:20", "7:35", "7:15", "8:00*", "7:40"], total: "37:50", manualCol: 3 },
  { name: "Усманова Малика", days: ["7:10", "6:50", "7:25", "7:15", "7:05"], total: "35:45", manualCol: -1 },
  { name: "Турсунов Шерзод", days: ["7:30", "7:08", "—", "7:45*", "7:12"], total: "29:35", manualCol: 3 },
];

const STATUS_BADGE = {
  in_school: { label: "В школе", cls: "bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300", icon: <CheckCircle2 className="h-3.5 w-3.5" /> },
  late: { label: "Опоздал", cls: "bg-amber-50 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300", icon: <Clock className="h-3.5 w-3.5" /> },
  absent: { label: "Отсутствует", cls: "bg-rose-50 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300", icon: <UserX className="h-3.5 w-3.5" /> },
  finished: { label: "Завершил смену", cls: "bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300", icon: <CheckCheck className="h-3.5 w-3.5" /> },
};

export default function DesignShowcasePage() {
  const { session } = useAuth();
  const { variant, setVariant } = useDesignVariant();
  const [device, setDevice] = useState<"desktop" | "mobile">("desktop");
  const [tab, setTab] = useState<"presence" | "timesheet">("presence");
  const [demoCheckedIn, setDemoCheckedIn] = useState(false);

  const theme = themeTokens(variant);

  return (
    <div className="min-h-screen bg-slate-100 px-4 py-6 text-slate-900 dark:bg-slate-950 dark:text-slate-50 sm:px-6 lg:px-10">
      <div className="mx-auto max-w-7xl space-y-6">
        {/* Шапка презентации */}
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <div className="inline-flex items-center gap-1.5 rounded-full bg-white px-3 py-1 text-xs font-semibold text-slate-600 shadow-sm ring-1 ring-slate-200 dark:bg-slate-900 dark:text-slate-300 dark:ring-slate-800">
              <Sparkles className="h-3.5 w-3.5 text-amber-500" />
              <span>Презентация для заказчика • НОУ «Новое Поколение»</span>
            </div>
            <h1 className="mt-2 text-2xl font-bold tracking-tight sm:text-3xl">
              Выберите дизайн системы «Школьный Табель»
            </h1>
            <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
              Нажмите на любой из 3 вариантов ниже — макет, цвета и шрифтовые акценты применяются сразу и к этой
              презентации, и ко всей рабочей панели.
            </p>
          </div>

          <Link
            to={session ? "/presence" : "/"}
            className="inline-flex items-center gap-2 rounded-xl bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white no-underline shadow-sm transition hover:bg-slate-800 dark:bg-white dark:text-slate-900 dark:hover:bg-slate-100"
          >
            <ArrowLeft className="h-4 w-4" />
            <span>{session ? "Вернуться в рабочую панель" : "Перейти ко входу в панель"}</span>
          </Link>
        </div>

        {/* 3 карточки выбора варианта */}
        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          {DESIGN_VARIANTS.map((v) => {
            const active = variant === v.id;
            return (
              <motion.button
                key={v.id}
                type="button"
                whileHover={{ y: -2 }}
                whileTap={{ scale: 0.99 }}
                onClick={() => setVariant(v.id)}
                className={cn(
                  "relative flex flex-col items-start justify-between gap-3 rounded-2xl border p-5 text-left transition-all",
                  active
                    ? "border-slate-900 bg-white shadow-lg ring-2 ring-slate-900/15 dark:border-white dark:bg-slate-900 dark:ring-white/20"
                    : "border-slate-200 bg-white/80 hover:border-slate-300 hover:bg-white dark:border-slate-800 dark:bg-slate-900/70",
                )}
              >
                <div className="flex w-full items-center justify-between gap-2">
                  <span className={cn("inline-flex h-8 w-8 items-center justify-center rounded-xl bg-gradient-to-br text-sm font-bold text-white shadow-sm", v.swatch)}>
                    {v.num}
                  </span>
                  {active ? (
                    <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs font-semibold text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300">
                      <Check className="h-3.5 w-3.5" />
                      Выбран сейчас
                    </span>
                  ) : (
                    <span className="text-xs font-medium text-slate-400">Нажмите для выбора</span>
                  )}
                </div>

                <div>
                  <div className="text-base font-bold text-slate-900 dark:text-white">{v.title}</div>
                  <p className="mt-1 text-xs leading-relaxed text-slate-500 dark:text-slate-400">{v.subtitle}</p>
                </div>

                <div className="w-full border-t border-slate-100 pt-2.5 text-[11.5px] font-medium text-slate-600 dark:border-slate-800 dark:text-slate-300">
                  Кому подходит: <strong>{v.audience}</strong>
                </div>
              </motion.button>
            );
          })}
        </div>

        {/* Переключатель Десктоп / Смартфон */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="inline-flex rounded-xl border border-slate-200 bg-white p-1 shadow-sm dark:border-slate-800 dark:bg-slate-900">
            <button
              type="button"
              onClick={() => setDevice("desktop")}
              className={cn(
                "border-0 px-3.5 py-1.5 text-xs font-semibold",
                device === "desktop"
                  ? "rounded-lg bg-slate-900 text-white dark:bg-white dark:text-slate-900"
                  : "bg-transparent text-slate-600 dark:text-slate-300",
              )}
            >
              <Monitor className="h-4 w-4" />
              Десктоп (Панель завуча)
            </button>
            <button
              type="button"
              onClick={() => setDevice("mobile")}
              className={cn(
                "border-0 px-3.5 py-1.5 text-xs font-semibold",
                device === "mobile"
                  ? "rounded-lg bg-slate-900 text-white dark:bg-white dark:text-slate-900"
                  : "bg-transparent text-slate-600 dark:text-slate-300",
              )}
            >
              <Smartphone className="h-4 w-4" />
              Смартфон учителя (GPS + Face ID)
            </button>
          </div>

          {device === "desktop" && (
            <div className="inline-flex rounded-xl border border-slate-200 bg-white p-1 shadow-sm dark:border-slate-800 dark:bg-slate-900">
              <button
                type="button"
                onClick={() => setTab("presence")}
                className={cn(
                  "border-0 px-3 py-1.5 text-xs font-semibold",
                  tab === "presence"
                    ? "rounded-lg bg-slate-100 text-slate-900 dark:bg-slate-800 dark:text-white"
                    : "bg-transparent text-slate-500",
                )}
              >
                <Activity className="h-3.5 w-3.5" />
                Монитор присутствия
              </button>
              <button
                type="button"
                onClick={() => setTab("timesheet")}
                className={cn(
                  "border-0 px-3 py-1.5 text-xs font-semibold",
                  tab === "timesheet"
                    ? "rounded-lg bg-slate-100 text-slate-900 dark:bg-slate-800 dark:text-white"
                    : "bg-transparent text-slate-500",
                )}
              >
                <CalendarRange className="h-3.5 w-3.5" />
                Месячный табель
              </button>
            </div>
          )}
        </div>

        {/* Живой макет */}
        {device === "desktop" ? (
          <motion.div
            key={variant}
            initial={{ opacity: 0.6, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.2 }}
            className={cn("overflow-hidden border shadow-2xl", theme.frame)}
          >
            {/* Фейковая шапка окна браузера */}
            <div className="flex items-center gap-2 border-b border-slate-200/80 bg-slate-50 px-4 py-2.5 text-xs text-slate-400 dark:border-slate-800 dark:bg-slate-900">
              <span className="h-2.5 w-2.5 rounded-full bg-rose-400" />
              <span className="h-2.5 w-2.5 rounded-full bg-amber-400" />
              <span className="h-2.5 w-2.5 rounded-full bg-emerald-400" />
              <span className="ml-3 rounded-md bg-white px-2.5 py-0.5 text-[11px] text-slate-500 ring-1 ring-slate-200 dark:bg-slate-800 dark:ring-slate-700">
                classcheck.school / {tab === "presence" ? "presence" : "timesheet"}
              </span>
            </div>

            {variant === "minimal" ? (
              /* Вариант 3: Top-Nav */
              <div className={cn("min-h-[540px] p-5 sm:p-7", theme.canvas)}>
                <div className="mx-auto mb-6 flex max-w-6xl flex-wrap items-center justify-between gap-3 rounded-full bg-white/95 px-4 py-2 shadow-md shadow-indigo-500/5 ring-1 ring-slate-200/70 dark:bg-slate-900 dark:ring-slate-800">
                  <div className="flex items-center gap-2.5">
                    <span className={cn("inline-flex h-8 w-8 items-center justify-center rounded-full text-white", theme.badgeBg)}>
                      <ShieldCheck className="h-4 w-4" />
                    </span>
                    <span className="text-sm font-bold">Школьный Табель</span>
                  </div>
                  <div className="flex flex-wrap items-center gap-1">
                    <button
                      type="button"
                      onClick={() => setTab("presence")}
                      className={cn("border-0 rounded-full px-3.5 py-1.5 text-xs font-semibold", tab === "presence" ? theme.topActive : "bg-transparent text-slate-500")}
                    >
                      Монитор
                    </button>
                    <button
                      type="button"
                      onClick={() => setTab("timesheet")}
                      className={cn("border-0 rounded-full px-3.5 py-1.5 text-xs font-semibold", tab === "timesheet" ? theme.topActive : "bg-transparent text-slate-500")}
                    >
                      Табель
                    </button>
                    <span className="rounded-full px-3 py-1.5 text-xs text-slate-500">Журнал</span>
                    <span className="rounded-full px-3 py-1.5 text-xs text-slate-500">Сотрудники</span>
                    <span className="rounded-full px-3 py-1.5 text-xs text-slate-500">Настройки</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <Avatar name="Рахимов Фарход" role="admin" size="sm" />
                    <span className="hidden text-xs font-semibold sm:inline">Завуч</span>
                  </div>
                </div>
                <div className="mx-auto max-w-6xl">
                  <PreviewMainContent variant={variant} tab={tab} />
                </div>
              </div>
            ) : (
              /* Вариант 1 (Emerald) и Вариант 2 (Academic Navy) с левым сайдбаром */
              <div className={cn("flex min-h-[540px] flex-col lg:flex-row", theme.canvas)}>
                <aside className={cn("w-full shrink-0 p-4 lg:w-64", theme.sidebar)}>
                  <div className={cn("mb-4 p-3", theme.schoolCard)}>
                    <div className="flex items-center gap-2.5">
                      <span className={cn("inline-flex h-9 w-9 shrink-0 items-center justify-center text-white", variant === "academic" ? "rounded-md bg-amber-500 text-slate-950" : "rounded-xl bg-gradient-to-br from-emerald-500 to-teal-600")}>
                        <ShieldCheck className="h-5 w-5" />
                      </span>
                      <div className="min-w-0">
                        <div className={cn("truncate text-sm font-bold", variant === "academic" ? "text-white" : "")}>Школьный Табель</div>
                        <div className={cn("truncate text-xs", variant === "academic" ? "text-blue-200" : "text-slate-500")}>
                          НОУ «Новое Поколение»
                        </div>
                      </div>
                    </div>
                  </div>

                  <div className="flex flex-row gap-1 overflow-x-auto lg:flex-col">
                    {[
                      { id: "presence", label: "Монитор присутствия", icon: <Activity className="h-4 w-4" /> },
                      { id: "timesheet", label: "Электронный табель", icon: <CalendarRange className="h-4 w-4" /> },
                      { id: "journal", label: "Журнал отметок", icon: <ClipboardList className="h-4 w-4" /> },
                      { id: "staff", label: "Сотрудники", icon: <Users className="h-4 w-4" /> },
                      { id: "settings", label: "Настройки школы", icon: <Settings className="h-4 w-4" /> },
                    ].map((item) => {
                      const isActive = item.id === tab;
                      return (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => {
                            if (item.id === "presence" || item.id === "timesheet") setTab(item.id);
                          }}
                          className={cn(
                            "justify-start whitespace-nowrap border-0 px-3 py-2 text-xs font-medium",
                            variant === "academic" ? "rounded-md" : "rounded-lg",
                            isActive ? theme.sideActive : theme.sideIdle,
                          )}
                        >
                          {item.icon}
                          <span>{item.label}</span>
                        </button>
                      );
                    })}
                  </div>
                </aside>
                <div className="min-w-0 flex-1 p-5 sm:p-7">
                  <PreviewMainContent variant={variant} tab={tab} />
                </div>
              </div>
            )}
          </motion.div>
        ) : (
          /* Превью на смартфоне учителя */
          <div className="flex justify-center py-4">
            <motion.div
              key={variant}
              initial={{ opacity: 0, scale: 0.96 }}
              animate={{ opacity: 1, scale: 1 }}
              className="w-full max-w-[380px] overflow-hidden rounded-[38px] border-[8px] border-slate-900 bg-white shadow-2xl dark:border-slate-800 dark:bg-slate-900"
            >
              {/* Вырез экрана */}
              <div className="flex items-center justify-between bg-slate-900 px-6 py-2 text-[11px] font-semibold text-white">
                <span>08:05</span>
                <span className="h-4 w-20 rounded-full bg-black" />
                <span>5G • 94%</span>
              </div>

              <div className={cn("space-y-4 p-5", theme.canvas)}>
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <span className={cn("inline-flex h-8 w-8 items-center justify-center rounded-xl text-white", theme.badgeBg)}>
                      <ShieldCheck className="h-4 w-4" />
                    </span>
                    <div>
                      <div className="text-xs font-bold">Школьный Табель</div>
                      <div className="text-[11px] text-slate-500">НОУ «Новое Поколение»</div>
                    </div>
                  </div>
                  <Avatar name="Каримова Дилноза" size="sm" />
                </div>

                {/* Статус геозоны */}
                <div className={cn("border-2 border-emerald-300 bg-emerald-50/90 p-4 dark:border-emerald-800 dark:bg-emerald-950/40", theme.cardRadius)}>
                  <div className="flex items-start gap-3">
                    <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-emerald-600 text-white">
                      <CheckCircle2 className="h-5 w-5" />
                    </span>
                    <div>
                      <div className="text-sm font-bold text-emerald-950 dark:text-emerald-100">
                        Вы находитесь в школе (дистанция 24 м)
                      </div>
                      <div className="mt-1 flex items-center gap-1 text-[11px] text-emerald-700 dark:text-emerald-300">
                        <MapPin className="h-3 w-3" />
                        <span>Точность GPS: ±8 м • Радиус 100 м</span>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Смена сегодня */}
                <div className={cn("border bg-white p-4 dark:border-slate-800 dark:bg-slate-900", theme.cardRadius)}>
                  <div className="text-xs font-semibold text-slate-500">Сегодня</div>
                  <div className="mt-1 text-sm font-bold">
                    {demoCheckedIn ? "На работе с 08:05 (Подтверждено Face ID)" : "Отметок пока нет"}
                  </div>
                </div>

                {/* Кнопки */}
                <div className="space-y-2.5">
                  <button
                    type="button"
                    disabled={demoCheckedIn}
                    onClick={() => setDemoCheckedIn(true)}
                    className={cn("w-full py-3.5 text-sm font-semibold text-white", theme.cardRadius, theme.btnPrimary)}
                  >
                    <LogIn className="h-4 w-4" />
                    Пришел на работу
                  </button>
                  <button
                    type="button"
                    disabled={!demoCheckedIn}
                    onClick={() => setDemoCheckedIn(false)}
                    className={cn("w-full border bg-white py-3.5 text-sm font-semibold text-slate-700 dark:bg-slate-800 dark:text-slate-200", theme.cardRadius)}
                  >
                    <LogOut className="h-4 w-4" />
                    Ушел с работы
                  </button>
                </div>

                <div className="flex items-center justify-center gap-1.5 pt-1 text-[11px] text-slate-500">
                  <Fingerprint className="h-3.5 w-3.5" />
                  <span>Защита от подмены GPS + Face ID / Touch ID</span>
                </div>
              </div>
            </motion.div>
          </div>
        )}
      </div>
    </div>
  );
}

function PreviewMainContent({ variant, tab }: { variant: DesignVariant; tab: "presence" | "timesheet" }) {
  const theme = themeTokens(variant);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="m-0 text-xl font-bold">
            {tab === "presence" ? "Монитор присутствия" : "Электронный табель"}
          </h2>
          <div className="text-xs text-slate-500">НОУ «Новое Поколение» • Начало смены 08:10 (Asia/Tashkent)</div>
        </div>
        {tab === "presence" ? (
          <span className="inline-flex items-center gap-2 rounded-full bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300">
            <Radio className="h-3.5 w-3.5" />
            <span>Обновление в реальном времени</span>
          </span>
        ) : (
          <button type="button" className={cn("px-3.5 py-2 text-xs font-semibold text-white", theme.cardRadius, theme.btnPrimary)}>
            <FileSpreadsheet className="h-4 w-4" />
            Скачать Excel (.xlsx)
          </button>
        )}
      </div>

      {tab === "presence" ? (
        <>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
            {[
              { label: "Всего активных", value: 28, accent: theme.accentBar },
              { label: "В школе", value: 21, accent: "border-l-emerald-500" },
              { label: "Опоздал", value: 3, accent: "border-l-amber-500" },
              { label: "Отсутствует", value: 2, accent: "border-l-rose-500" },
              { label: "Завершил", value: 2, accent: "border-l-slate-400" },
            ].map((k) => (
              <div
                key={k.label}
                className={cn(
                  "bg-white p-3.5 dark:bg-slate-900",
                  theme.cardRadius,
                  variant === "academic"
                    ? cn("border border-slate-200 border-l-4 dark:border-slate-800", k.accent)
                    : variant === "minimal"
                      ? "shadow-md shadow-indigo-500/5"
                      : "border border-slate-200/80 shadow-sm dark:border-slate-800",
                )}
              >
                <div className="text-[11px] font-medium text-slate-500">{k.label}</div>
                <div className="mt-1 text-2xl font-bold tabular-nums">{k.value}</div>
              </div>
            ))}
          </div>

          <div className={cn("overflow-hidden bg-white dark:bg-slate-900", theme.tableWrap)}>
            <table>
              <thead>
                <tr>
                  <th>Сотрудник</th>
                  <th>Статус</th>
                  <th>Приход</th>
                  <th>Уход</th>
                </tr>
              </thead>
              <tbody>
                {DEMO_TEACHERS.map((t) => {
                  const b = STATUS_BADGE[t.status];
                  return (
                    <tr key={t.name}>
                      <td>
                        <div className="flex items-center gap-2.5">
                          <Avatar name={t.name} role={t.role} size="sm" />
                          <strong className="text-xs sm:text-sm">{t.name}</strong>
                        </div>
                      </td>
                      <td>
                        <span className={cn("inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold", b.cls)}>
                          {b.icon}
                          {b.label}
                        </span>
                      </td>
                      <td className="tabular-nums font-medium">{t.inTime}</td>
                      <td className="tabular-nums font-medium">{t.outTime}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </>
      ) : (
        <div className={cn("overflow-hidden bg-white dark:bg-slate-900", theme.tableWrap)}>
          <table>
            <thead>
              <tr>
                <th>Сотрудник</th>
                <th className="text-center">16.11</th>
                <th className="text-center">17.11</th>
                <th className="text-center">18.11</th>
                <th className="text-center">19.11</th>
                <th className="text-center">20.11</th>
                <th>Итого</th>
              </tr>
            </thead>
            <tbody>
              {DEMO_TIMESHEET.map((r) => (
                <tr key={r.name}>
                  <td>
                    <div className="flex items-center gap-2">
                      <Avatar name={r.name} size="sm" />
                      <strong>{r.name}</strong>
                    </div>
                  </td>
                  {r.days.map((d, idx) => (
                    <td key={idx} className="text-center tabular-nums">
                      {idx === r.manualCol ? (
                        <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2 py-0.5 text-xs font-semibold text-amber-700 dark:bg-amber-950/60 dark:text-amber-300">
                          {d.replace("*", "")}
                          <Edit3 className="h-3 w-3" />
                        </span>
                      ) : (
                        <span>{d}</span>
                      )}
                    </td>
                  ))}
                  <td className="tabular-nums font-bold">{r.total}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

function themeTokens(variant: DesignVariant) {
  if (variant === "academic") {
    return {
      frame: "rounded-lg border-slate-300 dark:border-slate-700",
      canvas: "bg-slate-50 dark:bg-slate-950",
      sidebar: "bg-[#0f2547] text-white border-r border-blue-900",
      schoolCard: "rounded-md bg-blue-950/70 border border-blue-800/80",
      sideActive: "bg-amber-500 text-slate-950 font-semibold",
      sideIdle: "bg-transparent text-blue-100 hover:bg-blue-900/60",
      topActive: "bg-[#0f2547] text-white",
      badgeBg: "bg-[#0f2547]",
      cardRadius: "rounded-md",
      accentBar: "border-l-blue-900",
      tableWrap: "rounded-md border border-slate-300 dark:border-slate-800",
      btnPrimary: "bg-[#1e3a8a] hover:bg-[#172554]",
    };
  }
  if (variant === "minimal") {
    return {
      frame: "rounded-3xl border-slate-200/70 dark:border-slate-800",
      canvas: "bg-[#f7f8fc] dark:bg-slate-950",
      sidebar: "bg-white",
      schoolCard: "rounded-2xl bg-indigo-50/70",
      sideActive: "bg-indigo-50 text-indigo-700",
      sideIdle: "bg-transparent text-slate-600",
      topActive: "bg-indigo-600 text-white shadow-sm",
      badgeBg: "bg-gradient-to-br from-indigo-500 to-violet-600",
      cardRadius: "rounded-[20px]",
      accentBar: "border-l-indigo-500",
      tableWrap: "rounded-[20px] shadow-[0_10px_30px_-10px_rgba(79,70,229,0.12)] dark:border dark:border-slate-800",
      btnPrimary: "bg-gradient-to-r from-indigo-600 to-violet-600 hover:brightness-105",
    };
  }
  return {
    frame: "rounded-2xl border-slate-200 dark:border-slate-800",
    canvas: "bg-slate-100/80 dark:bg-slate-950",
    sidebar: "bg-white/90 border-r border-slate-200 dark:bg-slate-900 dark:border-slate-800",
    schoolCard: "rounded-xl border border-slate-200/80 bg-gradient-to-br from-emerald-50 to-white dark:border-slate-800 dark:from-emerald-950/30 dark:to-slate-900",
    sideActive: "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300",
    sideIdle: "bg-transparent text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800",
    topActive: "bg-emerald-600 text-white",
    badgeBg: "bg-gradient-to-br from-emerald-500 to-teal-600",
    cardRadius: "rounded-xl",
    accentBar: "border-l-emerald-600",
    tableWrap: "rounded-xl border border-slate-200 shadow-sm dark:border-slate-800",
    btnPrimary: "bg-gradient-to-r from-emerald-500 to-teal-600 hover:brightness-105",
  };
}
