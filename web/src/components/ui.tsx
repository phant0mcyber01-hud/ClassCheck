import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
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
    title: "Emerald Glass & Bento",
    shortTitle: "1. Emerald SaaS",
    subtitle: "Современный SaaS-стиль: изумрудные акценты, стекломорфизм и Bento-карточки",
    audience: "Технологичная современная школа",
    swatch: "from-emerald-500 to-teal-600",
  },
  {
    id: "academic",
    num: 2,
    title: "Academic Navy & Gold",
    shortTitle: "2. Academic Navy",
    subtitle: "Премиум-гимназия: тёмно-синий сайдбар, золотые акценты и строгая геометрия",
    audience: "Классический лицей / руководство",
    swatch: "from-[#0f2547] to-amber-500",
  },
  {
    id: "minimal",
    num: 3,
    title: "Minimal Indigo & Air",
    shortTitle: "3. Minimal Top-Nav",
    subtitle: "Воздушный минимализм: верхняя панель-капсула вместо сайдбара и мягкие тени",
    audience: "Максимум ширины под таблицы",
    swatch: "from-indigo-500 to-violet-600",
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

  return (
    <DesignVariantContext.Provider value={{ variant, setVariant }}>
      {children}
    </DesignVariantContext.Provider>
  );
}

export function useDesignVariant() {
  return useContext(DesignVariantContext);
}

export function DesignSwitcherBar({ showDemoLink = true }: { showDemoLink?: boolean }) {
  const { variant, setVariant } = useDesignVariant();

  return (
    <div className="mb-4 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200/80 bg-white/80 px-3 py-2 text-xs shadow-sm backdrop-blur dark:border-slate-800 dark:bg-slate-900/80">
      <div className="flex flex-wrap items-center gap-1.5">
        <span className="mr-1 inline-flex items-center gap-1.5 font-semibold text-slate-500 dark:text-slate-400">
          <Palette className="h-3.5 w-3.5" />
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
                  ? "border-slate-900 bg-slate-900 text-white shadow-sm hover:bg-slate-800 dark:border-white dark:bg-white dark:text-slate-900 dark:hover:bg-slate-100"
                  : "border-slate-200 bg-white text-slate-600 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300",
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
          className="inline-flex items-center gap-1.5 rounded-lg bg-slate-100 px-2.5 py-1 font-semibold text-slate-700 no-underline transition hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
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
    const update = () => setSize(measureScreen());
    update();
    window.addEventListener("resize", update);
    window.addEventListener("orientationchange", update);
    window.visualViewport?.addEventListener("resize", update);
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
      transition={{ duration: 0.25, ease: "easeOut" }}
      className={cn("space-y-5", className)}
    >
      {children}
    </motion.div>
  );
}

const AVATAR_GRADIENTS = [
  "from-blue-600 to-indigo-600",
  "from-sky-500 to-blue-700",
  "from-amber-500 to-orange-600",
  "from-violet-500 to-purple-600",
  "from-rose-500 to-pink-600",
  "from-cyan-500 to-blue-600",
];

function initialsOf(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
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
      : variant === "minimal"
        ? "from-indigo-500 to-violet-600"
        : "from-blue-600 to-sky-600";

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

  const neutralAccent =
    variant === "academic"
      ? "from-blue-900 via-blue-600 to-sky-400"
      : variant === "minimal"
        ? "from-indigo-500 via-violet-400 to-transparent"
        : "from-blue-600/70 via-sky-500/50 to-transparent";

  const tones = {
    neutral: {
      top: neutralAccent,
      left: variant === "academic" ? "border-l-4 border-l-blue-700 dark:border-l-blue-500" : "",
      icon:
        variant === "academic"
          ? "bg-blue-50 text-blue-700 dark:bg-blue-950/70 dark:text-blue-300"
          : variant === "minimal"
            ? "bg-indigo-50 text-indigo-600 dark:bg-indigo-950/60 dark:text-indigo-300"
            : "bg-blue-50 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300",
      ring:
        variant === "academic"
          ? "ring-blue-600/35 border-blue-600"
          : variant === "minimal"
            ? "ring-indigo-500/35 border-indigo-500"
            : "ring-blue-500/40 border-blue-500",
    },
    emerald: {
      top: "from-emerald-500 via-teal-400 to-transparent",
      left: "border-l-4 border-l-emerald-600 dark:border-l-emerald-500",
      icon: "bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300",
      ring: "ring-emerald-500/40 border-emerald-500",
    },
    amber: {
      top: "from-amber-500 via-orange-400 to-transparent",
      left: "border-l-4 border-l-amber-500 dark:border-l-amber-400",
      icon: "bg-amber-50 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300",
      ring: "ring-amber-500/40 border-amber-500",
    },
    rose: {
      top: "from-rose-500 via-pink-400 to-transparent",
      left: "border-l-4 border-l-rose-600 dark:border-l-rose-500",
      icon: "bg-rose-50 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300",
      ring: "ring-rose-500/40 border-rose-500",
    },
    slate: {
      top: "from-slate-400 via-slate-300 to-transparent",
      left: "border-l-4 border-l-slate-400 dark:border-l-slate-500",
      icon: "bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300",
      ring: "ring-slate-400/40 border-slate-500",
    },
  };
  const t = tones[tone];
  const Comp = onClick ? motion.button : motion.div;

  const shapeClass =
    variant === "academic"
      ? cn("rounded-md border border-slate-200 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900", t.left)
      : variant === "minimal"
        ? "rounded-[20px] border border-transparent bg-white shadow-[0_8px_28px_-8px_rgba(79,70,229,0.12)] dark:border-slate-800 dark:bg-slate-900"
        : "rounded-xl border border-slate-200/80 bg-white/90 shadow-sm backdrop-blur dark:border-slate-800 dark:bg-slate-900/85";

  return (
    <Comp
      {...(onClick ? { type: "button" as const, onClick } : {})}
      data-motion="true"
      whileHover={{ y: -2 }}
      whileTap={onClick ? { scale: 0.985 } : undefined}
      className={cn(
        "group relative block w-full overflow-hidden p-4 text-left transition-colors",
        shapeClass,
        onClick && "cursor-pointer hover:border-slate-300 hover:bg-slate-50/80 dark:hover:border-slate-700 dark:hover:bg-slate-800/80",
        active && cn("ring-2", t.ring),
      )}
    >
      {variant !== "academic" && (
        <span
          className={cn(
            "pointer-events-none absolute inset-x-0 top-0 h-[2px] bg-gradient-to-r opacity-75 transition-opacity group-hover:opacity-100",
            t.top,
          )}
        />
      )}
      <div className="flex items-start justify-between gap-3">
        <div>
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">{label}</div>
          <div className="mt-1.5 text-2xl font-bold tracking-tight text-slate-900 tabular-nums dark:text-white">
            {value}
          </div>
          {subtitle && <div className="mt-0.5 text-[11px] text-slate-400 dark:text-slate-500">{subtitle}</div>}
        </div>
        <span
          className={cn(
            "inline-flex h-9 w-9 shrink-0 items-center justify-center",
            variant === "minimal" ? "rounded-2xl" : variant === "academic" ? "rounded-md" : "rounded-lg",
            t.icon,
          )}
        >
          {icon}
        </span>
      </div>
    </Comp>
  );
}
