import { useEffect, useRef } from "react";
import { useLocation } from "react-router-dom";
import { supabase } from "./supabase";
import type { TelemetryLevel } from "./types";
import { sanitizeTelemetryMetadata, sanitizeTelemetryRoute, sanitizeTelemetryText } from "./utils";

export function detectPlatform(): "iPhone (iOS)" | "iPad (iOS)" | "Android" | "Desktop" {
  if (typeof navigator === "undefined") return "Desktop";
  const ua = navigator.userAgent;
  if (/iPhone|iPod/i.test(ua)) return "iPhone (iOS)";
  if (/iPad/i.test(ua) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1)) {
    return "iPad (iOS)";
  }
  if (/Android/i.test(ua)) return "Android";
  return "Desktop";
}

export function detectDeviceInfo(): string {
  if (typeof window === "undefined") return "unknown";
  const ua = navigator.userAgent;
  const browser = /Edg/i.test(ua)
    ? "Edge"
    : /YaBrowser/i.test(ua)
      ? "Yandex"
      : /CriOS|Chrome/i.test(ua)
        ? "Chrome"
        : /Safari/i.test(ua)
          ? "Safari"
          : /Firefox/i.test(ua)
            ? "Firefox"
            : "Browser";
  return `${window.innerWidth}×${window.innerHeight} • ${browser}`;
}

export async function logTelemetry({
  level = "info",
  eventName,
  message,
  route,
  metadata,
}: {
  level?: TelemetryLevel;
  eventName: string;
  message?: string;
  route?: string;
  metadata?: Record<string, unknown>;
}): Promise<void> {
  try {
    const { data } = await supabase.auth.getSession();
    if (!data.session) return;

    const cleanRoute = sanitizeTelemetryRoute(
      route ?? (typeof window !== "undefined" ? `${window.location.pathname}${window.location.search}` : "/"),
    );
    const cleanMessage = message ? sanitizeTelemetryText(message) : null;
    const cleanMeta = sanitizeTelemetryMetadata(metadata);

    await supabase.rpc("log_telemetry", {
      p_level: level,
      p_event_name: eventName,
      p_message: cleanMessage,
      p_platform: detectPlatform(),
      p_device_info: detectDeviceInfo(),
      p_route: cleanRoute,
      p_metadata: cleanMeta,
    });
  } catch {
    // Телеметрия никогда не должна ломать основной интерфейс
  }
}

export function useGlobalTelemetry(userId?: string) {
  const location = useLocation();
  const loggedSessionFor = useRef<string | null>(null);
  const lastRouteRef = useRef<string | null>(null);

  useEffect(() => {
    if (!userId) {
      loggedSessionFor.current = null;
      return;
    }
    if (loggedSessionFor.current !== userId) {
      loggedSessionFor.current = userId;
      void logTelemetry({
        level: "info",
        eventName: "auth.session_start",
        message: "Вход / открытие приложения",
        route: location.pathname,
        metadata: { userAgent: navigator.userAgent.slice(0, 180) },
      });
    }
  }, [userId, location.pathname]);

  useEffect(() => {
    if (!userId) return;
    const key = `${location.pathname}${location.search}`;
    if (lastRouteRef.current === key) return;
    lastRouteRef.current = key;
    void logTelemetry({
      level: "info",
      eventName: "page.view",
      message: `Открыта страница ${location.pathname}`,
      route: key,
    });
  }, [userId, location.pathname, location.search]);

  useEffect(() => {
    if (!userId) return;

    const onClick = (e: MouseEvent) => {
      const target = e.target as HTMLElement | null;
      const btn = target?.closest("button, a") as HTMLElement | null;
      if (!btn || btn.closest("[data-no-telemetry]")) return;
      const rawText = (btn.getAttribute("aria-label") || btn.textContent || "").replace(/\s+/g, " ").trim();
      if (!rawText) return;
      const safeLabel = sanitizeTelemetryText(rawText.slice(0, 90));
      void logTelemetry({
        level: "action",
        eventName: "ui.click",
        message: `Нажатие: «${safeLabel}»`,
        route: window.location.pathname,
        metadata: { tag: btn.tagName.toLowerCase(), label: safeLabel },
      });
    };

    const onError = (event: ErrorEvent) => {
      void logTelemetry({
        level: "error",
        eventName: "error.runtime",
        message: event.message || "Необработанная ошибка JS",
        route: window.location.pathname,
        metadata: {
          filename: event.filename,
          lineno: event.lineno,
          colno: event.colno,
          stack: event.error instanceof Error ? event.error.stack?.slice(0, 1000) : undefined,
        },
      });
    };

    const onUnhandledRejection = (event: PromiseRejectionEvent) => {
      const reason = event.reason;
      const msg = reason instanceof Error ? reason.message : String(reason);
      void logTelemetry({
        level: "error",
        eventName: "error.unhandled_promise",
        message: msg || "Необработанная ошибка Promise",
        route: window.location.pathname,
        metadata: {
          stack: reason instanceof Error ? reason.stack?.slice(0, 1000) : undefined,
        },
      });
    };

    document.addEventListener("click", onClick, true);
    window.addEventListener("error", onError);
    window.addEventListener("unhandledrejection", onUnhandledRejection);
    return () => {
      document.removeEventListener("click", onClick, true);
      window.removeEventListener("error", onError);
      window.removeEventListener("unhandledrejection", onUnhandledRejection);
    };
  }, [userId]);
}
