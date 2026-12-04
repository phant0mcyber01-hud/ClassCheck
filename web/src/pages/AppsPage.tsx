import { useState } from "react";
import {
  Apple,
  Check,
  Copy,
  Download,
  ExternalLink,
  Fingerprint,
  Laptop,
  ShieldCheck,
  Smartphone,
} from "lucide-react";
import { PageTransition } from "../components/ui";
import { detectPlatform } from "../telemetry";

const REPO_URL = "https://github.com/phant0mcyber01-hud/ClassCheck";
const ANDROID_WORKFLOW_URL = `${REPO_URL}/releases/latest/download/ClassCheck.apk`;
const ANDROID_ACTIONS_URL = `${REPO_URL}/actions/workflows/build-android.yml`;

export default function AppsPage() {
  const platform = detectPlatform();
  const originUrl =
    typeof window !== "undefined"
      ? new URL(import.meta.env.BASE_URL || "/", window.location.origin).href.replace(/\/$/, "")
      : "https://phant0mcyber01-hud.github.io/ClassCheck";
  const [copiedUrl, setCopiedUrl] = useState(false);

  async function copyLink() {
    await navigator.clipboard.writeText(originUrl);
    setCopiedUrl(true);
    setTimeout(() => setCopiedUrl(false), 2500);
  }

  return (
    <PageTransition>
      <div className="page-header">
        <div>
          <h1>Приложения для телефонов и ПК</h1>
          <div className="muted small mt-0.5">
            Готовые инструкции и ссылки для Android, iPhone (iOS) и компьютеров (Windows / macOS)
          </div>
        </div>
        <button type="button" className="primary sm" data-no-telemetry onClick={copyLink}>
          {copiedUrl ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
          {copiedUrl ? "Ссылка скопирована" : "Копировать ссылку для сотрудников"}
        </button>
      </div>

      <div className="rounded-lg border border-blue-200 bg-blue-50/80 p-3.5 text-xs text-slate-700 dark:border-blue-900 dark:bg-blue-950/40 dark:text-slate-200">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span>
            Ваше текущее устройство: <strong className="text-blue-700 dark:text-blue-300">{platform}</strong>
          </span>
          <span className="font-mono text-[11px] text-slate-600 dark:text-slate-300">{originUrl}</span>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        {/* Android */}
        <div
          className={`card flex flex-col justify-between gap-4 border-2 ${
            platform === "Android"
              ? "border-blue-600 ring-2 ring-blue-500/20"
              : "border-slate-200 dark:border-slate-800"
          }`}
        >
          <div className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex h-10 w-10 items-center justify-center rounded-lg bg-blue-600 text-white">
                <Smartphone className="h-5 w-5" />
              </span>
              <span className="badge ok">APK + PWA</span>
            </div>
            <div>
              <h2 className="m-0 text-base font-bold text-slate-900 dark:text-white">Android (смартфоны)</h2>
              <p className="muted mt-1 text-xs">
                Нативное Flutter-приложение или установка через Chrome без магазина приложений.
              </p>
            </div>
            <ul className="m-0 space-y-1.5 pl-4 text-xs text-slate-600 dark:text-slate-300">
              <li>Отпечаток пальца, распознавание лица и резервный PIN/пароль экрана.</li>
              <li>Высокоточный GPS (3 замера за 5 с) и блокировка подмены Mock Location.</li>
              <li>Поддержка менеджера паролей Google (Autofill).</li>
            </ul>
          </div>

          <div className="space-y-2 pt-2">
            <a
              href={ANDROID_WORKFLOW_URL}
              target="_blank"
              rel="noreferrer"
              className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-blue-600 px-3.5 py-2.5 text-xs font-semibold text-white no-underline transition hover:bg-blue-700"
            >
              <Download className="h-4 w-4" />
              Скачать ClassCheck.apk (последняя версия)
              <ExternalLink className="h-3.5 w-3.5" />
            </a>
            <div className="text-[11px] text-slate-500 dark:text-slate-400">
              Запасная ссылка:{" "}
              <a href={ANDROID_ACTIONS_URL} target="_blank" rel="noreferrer" className="text-blue-600 underline dark:text-blue-400">
                GitHub Actions
              </a>{" "}
              • либо в Chrome: <strong>⋮ → Добавить на гл. экран</strong>.
            </div>
          </div>
        </div>

        {/* iPhone / iPad */}
        <div
          className={`card flex flex-col justify-between gap-4 border-2 ${
            platform === "iPhone (iOS)" || platform === "iPad (iOS)"
              ? "border-blue-600 ring-2 ring-blue-500/20"
              : "border-slate-200 dark:border-slate-800"
          }`}
        >
          <div className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex h-10 w-10 items-center justify-center rounded-lg bg-[#0f2547] text-white">
                <Apple className="h-5 w-5" />
              </span>
              <span className="badge neutral">Face ID • Safari PWA</span>
            </div>
            <div>
              <h2 className="m-0 text-base font-bold text-slate-900 dark:text-white">iPhone и iPad (iOS)</h2>
              <p className="muted mt-1 text-xs">
                Устанавливается за 5 секунд прямо из Safari без App Store и кабеля.
              </p>
            </div>
            <ol className="m-0 space-y-1.5 pl-4 text-xs text-slate-600 dark:text-slate-300">
              <li>
                Откройте ссылку <span className="font-mono">{originUrl}</span> в <strong>Safari</strong>.
              </li>
              <li>
                Нажмите <strong>«Поделиться»</strong> (квадрат со стрелкой вверх) → <strong>«На экран Домой»</strong>.
              </li>
              <li>
                Включите сохранение пароля в Связке ключей iCloud и подтверждайте отметку по{" "}
                <strong>Face ID / Touch ID</strong>.
              </li>
            </ol>
          </div>

          <div className="flex items-center gap-2 rounded-lg bg-slate-50 p-2.5 text-[11px] text-slate-600 dark:bg-slate-800/60 dark:text-slate-300">
            <Fingerprint className="h-4 w-4 shrink-0 text-blue-600 dark:text-blue-400" />
            <span>Биометрия WebAuthn + пароль iCloud работают автоматически по HTTPS.</span>
          </div>
        </div>

        {/* Desktop */}
        <div
          className={`card flex flex-col justify-between gap-4 border-2 ${
            platform === "Desktop"
              ? "border-blue-600 ring-2 ring-blue-500/20"
              : "border-slate-200 dark:border-slate-800"
          }`}
        >
          <div className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex h-10 w-10 items-center justify-center rounded-lg bg-blue-800 text-white">
                <Laptop className="h-5 w-5" />
              </span>
              <span className="badge neutral">Windows • macOS • Linux</span>
            </div>
            <div>
              <h2 className="m-0 text-base font-bold text-slate-900 dark:text-white">Компьютеры (ПК)</h2>
              <p className="muted mt-1 text-xs">
                Полная панель завуча, директора и разработчика в браузере или как отдельное окно.
              </p>
            </div>
            <ul className="m-0 space-y-1.5 pl-4 text-xs text-slate-600 dark:text-slate-300">
              <li>Монитор присутствия в реальном времени и электронный табель с выгрузкой в Excel.</li>
              <li>Массовый перенос списка учителей из Excel, Word и Google Таблиц.</li>
              <li>В Chrome/Edge нажмите иконку <strong>«Установить»</strong> в адресной строке для ярлыка на рабочий стол.</li>
            </ul>
          </div>

          <a
            href={REPO_URL}
            target="_blank"
            rel="noreferrer"
            className="inline-flex w-full items-center justify-center gap-2 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 no-underline transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
          >
            <ShieldCheck className="h-4 w-4 text-blue-600 dark:text-blue-400" />
            Репозиторий проекта (GitHub)
            <ExternalLink className="h-3.5 w-3.5" />
          </a>
        </div>
      </div>
    </PageTransition>
  );
}
