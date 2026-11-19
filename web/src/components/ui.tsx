import { useEffect, useState, type ReactNode } from "react";
import { motion } from "framer-motion";
import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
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
  "from-emerald-500 to-teal-600",
  "from-sky-500 to-indigo-600",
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
  role?: "admin" | "teacher";
  size?: "sm" | "md" | "lg";
}) {
  const sizes = {
    sm: "h-7 w-7 text-[11px]",
    md: "h-9 w-9 text-xs",
    lg: "h-11 w-11 text-sm",
  };
  const gradient = role === "admin" ? "from-emerald-500 to-teal-700" : AVATAR_GRADIENTS[hashName(name)];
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
  const tones = {
    neutral: {
      top: "from-emerald-500/60 via-teal-400/40 to-transparent",
      icon: "bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-200",
      ring: "ring-emerald-500/40 border-emerald-500",
    },
    emerald: {
      top: "from-emerald-500 via-teal-400 to-transparent",
      icon: "bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300",
      ring: "ring-emerald-500/40 border-emerald-500",
    },
    amber: {
      top: "from-amber-500 via-orange-400 to-transparent",
      icon: "bg-amber-50 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300",
      ring: "ring-amber-500/40 border-amber-500",
    },
    rose: {
      top: "from-rose-500 via-pink-400 to-transparent",
      icon: "bg-rose-50 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300",
      ring: "ring-rose-500/40 border-rose-500",
    },
    slate: {
      top: "from-slate-400 via-slate-300 to-transparent",
      icon: "bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300",
      ring: "ring-slate-400/40 border-slate-500",
    },
  };
  const t = tones[tone];
  const Comp = onClick ? motion.button : motion.div;

  return (
    <Comp
      {...(onClick ? { type: "button" as const, onClick } : {})}
      whileHover={{ y: -2 }}
      whileTap={onClick ? { scale: 0.985 } : undefined}
      className={cn(
        "group relative overflow-hidden rounded-xl border border-slate-200/80 bg-white/90 p-4 text-left shadow-sm backdrop-blur transition-colors dark:border-slate-800 dark:bg-slate-900/85",
        onClick && "cursor-pointer hover:border-slate-300 dark:hover:border-slate-700",
        active && cn("ring-2", t.ring),
      )}
    >
      <span
        className={cn(
          "pointer-events-none absolute inset-x-0 top-0 h-[2px] bg-gradient-to-r opacity-75 transition-opacity group-hover:opacity-100",
          t.top,
        )}
      />
      <div className="flex items-start justify-between gap-3">
        <div>
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">{label}</div>
          <div className="mt-1.5 text-2xl font-bold tracking-tight text-slate-900 tabular-nums dark:text-white">
            {value}
          </div>
          {subtitle && <div className="mt-0.5 text-[11px] text-slate-400 dark:text-slate-500">{subtitle}</div>}
        </div>
        <span className={cn("inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg", t.icon)}>
          {icon}
        </span>
      </div>
    </Comp>
  );
}
