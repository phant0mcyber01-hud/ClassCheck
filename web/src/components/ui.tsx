import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { Link } from "react-router-dom";
import { motion } from "framer-motion";
import { clsx, type ClassValue } from "clsx";
import { Palette, Presentation } from "lucide-react";
import { twMerge } from "tailwind-merge";
import type { Role } from "../types";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export type DesignVariant = "emerald" | "academic" | "minimal";

export interface DesignMeta {
  id: DesignVariant;
  num: number;
  title: string;
  shortTitle: string;
  subtitle: string;
  audience: string;
  swatch: string;
}

export const DESIGN_VARIANTS: DesignMeta[] = [
  {
    id: "emerald",
    num: 1,
    title: "Royal Blue Glass & Bento",
    shortTitle: "1. Cobalt Glass",
    subtitle: "Современный SaaS-стиль: синие стеклянные акценты и Bento-карточки",
    audience: "Технологичная современная школа",
    swatch: "from-blue-600 to-sky-500",
  },
  {
    id: "academic",
    num: 2,
    title: "Academic Navy & Royal Blue",
    shortTitle: "2. Academic Navy",
    subtitle: "Премиум-гимназия: глубокий синий сайдбар, кристальные акценты и строгая геометрия",
    audience: "Классический лицей / руководство",
    swatch: "from-[#0f2547] to-blue-500",
  },
  {
    id: "minimal",
    num: 3,
    title: "Minimal Azure & Air",
    shortTitle: "3. Minimal Top-Nav",
    subtitle: "Воздушный минимализм: верхняя синяя панель-капсула и мягкие тени",
    audience: "Максимум ширины под таблицы",
    swatch: "from-blue-600 to-cyan-500",
  },
];

interface DesignContextValue {
  variant: DesignVariant;
  setVariant: (v: DesignVariant) => void;
}

const DesignVariantContext = createContext<DesignContextValue>({
  variant: "academic",
  setVariant: () => {},
});

export function DesignVariantProvider({ children }: { children: ReactNode }) {
  const [variant, setVariant] = useState<DesignVariant>(() => {
    const saved = localStorage.getItem("classcheck-design-style");
    return saved === "emerald" || saved === "minimal" || saved === "academic" ? saved : "academic";
  });

  useEffect(() => {
    document.documentElement.dataset.design = variant;
    localStorage.setItem("classcheck-design-style", variant);
  }, [variant]);

  const value = useMemo(() => ({ variant, setVariant }), [variant]);

  return <DesignVariantContext.Provider value={value}>{children}</DesignVariantContext.Provider>;
}

export function useDesignVariant() {
  return useContext(DesignVariantContext);
}

export function DesignSwitcherBar({ showDemoLink = true }: { showDemoLink?: boolean }) {
  const { variant, setVariant } = useDesignVariant();

  return (
    <div className="mb-4 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-blue-200/70 bg-white/90 px-3 py-2 text-xs shadow-sm backdrop-blur dark:border-slate-800 dark:bg-slate-900/90">
      <div className="flex flex-wrap items-center gap-1.5">
        <span className="mr-1 inline-flex items-center gap-1.5 font-semibold text-slate-500 dark:text-slate-400">
          <Palette className="h-3.5 w-3.5 text-blue-600 dark:text-blue-400" />
          <span>Стиль дизайна:</span>
        </span>
        {DESIGN_VARIANTS.map((v) => {
          const active = variant === v.id;
          return (
            <button
              key={v.id}
              type="button"
              onClick={() => setVariant(v.id)}
              className={cn(
                "sm gap-1.5 rounded-lg px-2.5 py-1 text-xs font-medium transition-all",
                active
                  ? "border-blue-600 bg-blue-600 text-white shadow-sm hover:bg-blue-700 dark:border-blue-500 dark:bg-blue-600"
                  : "border-slate-200 bg-white text-slate-600 hover:bg-blue-50/70 hover:text-blue-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700",
              )}
            >
              <span className={cn("h-2.5 w-2.5 rounded-full bg-gradient-to-br", v.swatch)} />
              <span>{v.shortTitle}</span>
            </button>
          );
        })}
      </div>

      {showDemoLink && (
        <Link
          to="/demo"
          className="inline-flex items-center gap-1.5 rounded-lg bg-blue-50 px-2.5 py-1 font-semibold text-blue-700 no-underline transition hover:bg-blue-100 dark:bg-blue-950/60 dark:text-blue-300 dark:hover:bg-blue-900/60"
        >
          <Presentation className="h-3.5 w-3.5" />
          <span>Презентация для заказчика</span>
        </Link>
      )}
    </div>
  );
}

export interface ScreenSize {
  width: number;
  isPhone: boolean;
  isCompact: boolean;
  isMobileNav: boolean;
  isTouchDevice: boolean;
}

function measureScreen(): ScreenSize {
  if (typeof window === "undefined") {
    return { width: 1280, isPhone: false, isCompact: false, isMobileNav: false, isTouchDevice: false };
  }
  const width = window.visualViewport?.width ? Math.round(window.visualViewport.width) : window.innerWidth;
  const isTouchDevice =
    navigator.maxTouchPoints > 0 || /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent);
  return {
    width,
    isPhone: width < 640,
    isCompact: width < 920,
    isMobileNav: width < 1024,
    isTouchDevice,
  };
}

export function useScreenSize(): ScreenSize {
  const [size, setSize] = useState<ScreenSize>(measureScreen);

  useEffect(() => {
    const update = () => {
      const next = measureScreen();
      setSize((prev) =>
        prev.width === next.width &&
        prev.isPhone === next.isPhone &&
        prev.isCompact === next.isCompact &&
        prev.isMobileNav === next.isMobileNav &&
        prev.isTouchDevice === next.isTouchDevice
          ? prev
          : next,
      );
    };
    update();
    window.addEventListener("resize", update, { passive: true });
    window.addEventListener("orientationchange", update, { passive: true });
    window.visualViewport?.addEventListener("resize", update, { passive: true });
    return () => {
      window.removeEventListener("resize", update);
      window.removeEventListener("orientationchange", update);
      window.visualViewport?.removeEventListener("resize", update);
    };
  }, []);

  return size;
}

export function PageTransition({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.22, ease: "easeOut" }}
      className={cn("space-y-5", className)}
    >
      {children}
    </motion.div>
  );
}

const AVATAR_GRADIENTS = [
  "from-blue-600 to-blue-800",
  "from-sky-500 to-blue-700",
  "from-cyan-500 to-blue-600",
  "from-blue-500 to-sky-700",
  "from-slate-600 to-blue-700",
  "from-blue-700 to-sky-600",
];

function initialsOf(name: string): string {
  const parts = name
    .trim()
    .split(/\s+/)
    .map((w) => w.replace(/^[^A-Za-zА-Яа-яЁё0-9]+/, ""))
    .filter(Boolean);
  if (parts.length === 0) return "?";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[1][0]).toUpperCase();
}

function hashName(name: string): number {
  let h = 0;
  for (let i = 0; i < name.length; i++) h = (h * 31 + name.charCodeAt(i)) >>> 0;
  return h % AVATAR_GRADIENTS.length;
}

export function Avatar({
  name,
  role,
  size = "md",
}: {
  name: string;
  role?: Role;
  size?: "sm" | "md" | "lg";
}) {
  const { variant } = useDesignVariant();
  const sizes = {
    sm: "h-7 w-7 text-[11px]",
    md: "h-9 w-9 text-xs",
    lg: "h-11 w-11 text-sm",
  };
  const adminGradient =
    variant === "academic"
      ? "from-[#1e3a8a] to-[#2563eb] ring-blue-300/80"
      : "from-blue-600 to-sky-500 ring-blue-200/80";

  const gradient =
    role === "admin" || role === "developer" ? adminGradient : AVATAR_GRADIENTS[hashName(name)];
  return (
    <span
      className={cn(
        "inline-flex shrink-0 items-center justify-center rounded-full bg-gradient-to-br font-semibold text-white shadow-sm ring-2 ring-white/80 dark:ring-slate-900/80",
        gradient,
        sizes[size],
      )}
    >
      {initialsOf(name)}
    </span>
  );
}

export function MagicKpiCard({
  label,
  value,
  icon,
  tone = "neutral",
  active,
  onClick,
  subtitle,
}: {
  label: string;
  value: string | number;
  icon: ReactNode;
  tone?: "neutral" | "emerald" | "amber" | "rose" | "slate";
  active?: boolean;
  onClick?: () => void;
  subtitle?: string;
}) {
  const { variant } = useDesignVariant();

  const tones = {
    neutral: {
      top: "from-blue-600 via-sky-500 to-transparent",
      icon: "bg-blue-50 text-blue-700 dark:bg-blue-950/70 dark:text-blue-300",
      ring: "ring-blue-500/35 border-blue-500 bg-blue-50/35 dark:bg-blue-950/30",
    },
    emerald: {
      top: "from-emerald-500 via-teal-400 to-transparent",
      icon: "bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300",
      ring: "ring-emerald-500/35 border-emerald-500 bg-emerald-50/30 dark:bg-emerald-950/25",
    },
    amber: {
      top: "from-amber-500 via-orange-400 to-transparent",
      icon: "bg-amber-50 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300",
      ring: "ring-amber-500/35 border-amber-500 bg-amber-50/30 dark:bg-amber-950/25",
    },
    rose: {
      top: "from-rose-500 via-pink-400 to-transparent",
      icon: "bg-rose-50 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300",
      ring: "ring-rose-500/35 border-rose-500 bg-rose-50/30 dark:bg-rose-950/25",
    },
    slate: {
      top: "from-slate-400 via-slate-300 to-transparent",
      icon: "bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300",
      ring: "ring-blue-400/35 border-blue-400",
    },
  };
  const t = tones[tone];
  const Comp = onClick ? motion.button : motion.div;

  const shapeClass =
    variant === "minimal"
      ? "rounded-2xl border border-slate-200/70 bg-white shadow-[0_10px_28px_-10px_rgba(37,99,235,0.14)] dark:border-slate-800 dark:bg-[#0b1428]"
      : "rounded-xl border border-slate-200/90 bg-white/95 shadow-sm backdrop-blur dark:border-slate-800 dark:bg-[#0b1428]/95";

  return (
    <Comp
      {...(onClick ? { type: "button" as const, onClick } : {})}
      data-motion="true"
      whileHover={{ y: -2 }}
      whileTap={onClick ? { scale: 0.985 } : undefined}
      className={cn(
        "group relative block w-full overflow-hidden p-4 text-left transition-colors",
        shapeClass,
        onClick && "cursor-pointer hover:border-blue-300 hover:bg-blue-50/30 dark:hover:border-blue-700 dark:hover:bg-[#111d38]",
        active && cn("ring-2", t.ring),
      )}
    >
      <span
        className={cn(
          "pointer-events-none absolute inset-x-0 top-0 h-[2.5px] bg-gradient-to-r transition-opacity",
          active ? "opacity-100" : "opacity-60 group-hover:opacity-100",
          t.top,
        )}
      />
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="truncate text-xs font-medium text-slate-500 dark:text-slate-400">{label}</div>
          <div className="mt-1.5 text-2xl font-bold tracking-tight text-slate-900 tabular-nums dark:text-white">
            {value}
          </div>
          {subtitle && <div className="mt-0.5 text-[11px] text-slate-400 dark:text-slate-500">{subtitle}</div>}
        </div>
        <span className={cn("inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl", t.icon)}>
          {icon}
        </span>
      </div>
    </Comp>
  );
}
