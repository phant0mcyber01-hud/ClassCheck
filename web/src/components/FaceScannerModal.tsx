import { useEffect, useRef, useState } from "react";
import { motion } from "framer-motion";
import {
  AlertCircle,
  ArrowLeft,
  Camera,
  Check,
  CheckCircle2,
  Eye,
  Loader2,
  RefreshCw,
  Smartphone,
  Sun,
} from "lucide-react";
import {
  averageDescriptors,
  detectSingleFaceDescriptor,
  loadFaceModels,
  snapshotVideoToCanvas,
} from "../faceAuth";
import { logTelemetry } from "../telemetry";

export type FaceScanMode = "register" | "verify";

export interface FaceScanResult {
  descriptor: number[];
  descriptor2?: number[];
}

type ScanPhase =
  | "starting_camera"
  | "loading_models"
  | "scanning"
  | "submitting"
  | "error";

async function openFrontCameraStream(): Promise<MediaStream> {
  const attempts: MediaStreamConstraints[] = [
    {
      video: {
        facingMode: { ideal: "user" },
        width: { ideal: 640 },
        height: { ideal: 480 },
      },
      audio: false,
    },
    {
      video: { facingMode: "user" },
      audio: false,
    },
    {
      video: true,
      audio: false,
    },
  ];

  let lastErr: unknown = null;
  for (let i = 0; i < attempts.length; i++) {
    try {
      return await navigator.mediaDevices.getUserMedia(attempts[i]);
    } catch (err) {
      lastErr = err;
      const name = (err as DOMException)?.name ?? "";
      if (
        name === "NotAllowedError" ||
        name === "PermissionDeniedError" ||
        name === "NotFoundError" ||
        name === "DevicesNotFoundError"
      ) {
        break;
      }
    }
  }

  const name = (lastErr as DOMException)?.name ?? "";
  if (name === "NotAllowedError" || name === "PermissionDeniedError") {
    throw new Error("Нет доступа к камере. Разрешите камеру в настройках браузера и попробуйте снова");
  }
  if (name === "NotFoundError" || name === "DevicesNotFoundError") {
    throw new Error("На этом устройстве не найдена фронтальная камера");
  }
  throw new Error("Не удалось запустить камеру. Закройте другие приложения с камерой и повторите");
}

async function attachAndPlayVideo(
  video: HTMLVideoElement,
  stream: MediaStream,
  isCancelled: () => boolean,
): Promise<void> {
  video.defaultMuted = true;
  video.muted = true;
  video.playsInline = true;
  video.autoplay = true;
  video.setAttribute("playsinline", "true");
  video.setAttribute("webkit-playsinline", "true");
  video.srcObject = stream;

  // Вызываем video.play() СРАЗУ без предварительного ожидания (важно для iPhone в режиме энергосбережения,
  // где autoPlay отключён и задержка перед play() сбрасывает жест пользователя).
  const tryPlay = async () => {
    try {
      await video.play();
      return true;
    } catch (err) {
      const name = (err as DOMException)?.name ?? "";
      if (name === "AbortError" || isCancelled()) {
        return false;
      }
      throw new Error("Браузер заблокировал воспроизведение камеры. Нажмите «Попробовать ещё раз»");
    }
  };

  let played = await tryPlay();
  if (isCancelled()) return;

  if (!played || video.readyState < 1) {
    await new Promise<void>((resolve) => {
      if (video.readyState >= 1 && video.videoWidth > 0) {
        resolve();
        return;
      }
      let settled = false;
      const done = () => {
        if (settled) return;
        settled = true;
        video.removeEventListener("loadedmetadata", done);
        video.removeEventListener("canplay", done);
        window.clearTimeout(timer);
        resolve();
      };
      const timer = window.setTimeout(done, 3500);
      video.addEventListener("loadedmetadata", done);
      video.addEventListener("canplay", done);
    });

    if (isCancelled()) return;
    if (video.paused) {
      played = await tryPlay();
      void played;
    }
  }

  // Дожидаемся реальных размеров видеокадра (readyState >= 2 и videoWidth > 0)
  const readyDeadline = Date.now() + 4500;
  while (!isCancelled() && (video.readyState < 2 || video.videoWidth === 0 || video.videoHeight === 0)) {
    if (Date.now() > readyDeadline) break;
    if (video.paused) {
      await video.play().catch(() => {});
    }
    await new Promise((r) => setTimeout(r, 70));
  }
}

export function FaceScannerModal({
  mode,
  title,
  subtitle,
  onCancel,
  onCaptured,
  onRequestManual,
}: {
  mode: FaceScanMode;
  title: string;
  subtitle?: string;
  onCancel: () => void;
  onCaptured: (result: FaceScanResult) => Promise<void> | void;
  onRequestManual?: (reasonDetail: string) => void;
}) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const cancelledRef = useRef(false);
  const onCapturedRef = useRef(onCaptured);
  onCapturedRef.current = onCaptured;

  const targetFrames = 2;

  const [phase, setPhase] = useState<ScanPhase>("starting_camera");
  const [cameraReady, setCameraReady] = useState(false);
  const [statusText, setStatusText] = useState("Включаем фронтальную камеру…");
  const [faceDetected, setFaceDetected] = useState(false);
  const [progress, setProgress] = useState({ current: 0, total: targetFrames });
  const [error, setError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(1);

  const stopCamera = () => {
    const video = videoRef.current;
    if (video) {
      try {
        video.pause();
      } catch {
        // ignore
      }
      video.srcObject = null;
    }
    const stream = streamRef.current;
    if (stream) {
      for (const track of stream.getTracks()) {
        try {
          track.stop();
        } catch {
          // ignore
        }
      }
      streamRef.current = null;
    }
  };

  useEffect(() => {
    cancelledRef.current = false;
    setPhase("starting_camera");
    setCameraReady(false);
    setStatusText("Включаем фронтальную камеру…");
    setProgress({ current: 0, total: targetFrames });
    setFaceDetected(false);
    setError(null);

    const run = async () => {
      try {
        if (!navigator.mediaDevices || typeof navigator.mediaDevices.getUserMedia !== "function") {
          throw new Error("Камера недоступна в этом браузере. Откройте сайт по HTTPS в Safari или Chrome");
        }

        // 1. СНАЧАЛА запрашиваем камеру (первым действием для сохранения user-gesture на iOS Safari),
        //    и параллельно запускаем загрузку/прогрев моделей распознавания.
        const streamPromise = openFrontCameraStream();
        let modelsReady = false;
        const modelsPromise = loadFaceModels().then((mod) => {
          modelsReady = true;
          return mod;
        });
        modelsPromise.catch(() => {});

        const stream = await streamPromise;
        if (cancelledRef.current) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }

        streamRef.current = stream;
        const video = videoRef.current;
        if (!video) {
          throw new Error("Видеоэлемент камеры не готов. Нажмите «Попробовать ещё раз»");
        }

        await attachAndPlayVideo(video, stream, () => cancelledRef.current);
        if (cancelledRef.current) return;

        setCameraReady(true);

        if (!modelsReady) {
          setPhase("loading_models");
          setStatusText("Подготавливаем распознавание…");
          await modelsPromise;
          if (cancelledRef.current) return;
        } else {
          await modelsPromise;
          if (cancelledRef.current) return;
        }

        setPhase("scanning");
        setStatusText(mode === "register" ? "Посмотрите прямо в камеру" : "Смотрите прямо в камеру");

        // Даём автоэкспозиции фронтальной камеры стабилизироваться (~280 мс)
        await new Promise((r) => setTimeout(r, 280));
        if (cancelledRef.current) return;

        const scratchCanvas = document.createElement("canvas");
        const captured: number[][] = [];
        const deadline = Date.now() + 25_000;
        let consecutiveFrameErrors = 0;

        while (!cancelledRef.current && captured.length < targetFrames && Date.now() < deadline) {
          await new Promise<void>((r) => requestAnimationFrame(() => r()));
          if (cancelledRef.current) return;

          const activeTrack = streamRef.current?.getVideoTracks()[0];
          if (activeTrack && activeTrack.readyState === "ended") {
            throw new Error("Камера была прервана системой. Нажмите «Попробовать ещё раз»");
          }

          if (video.paused && !video.ended) {
            await video.play().catch(() => {});
          }

          if (snapshotVideoToCanvas(video, scratchCanvas, 320)) {
            let detected: { descriptor: number[]; score: number } | null = null;
            try {
              detected = await detectSingleFaceDescriptor(scratchCanvas);
              consecutiveFrameErrors = 0;
            } catch {
              consecutiveFrameErrors += 1;
              if (consecutiveFrameErrors >= 5) {
                throw new Error("Сбой распознавания на устройстве. Нажмите «Попробовать ещё раз»");
              }
              await new Promise((r) => setTimeout(r, 250));
              continue;
            }

            if (cancelledRef.current) return;

            if (detected) {
              setFaceDetected(true);
              captured.push(detected.descriptor);
              setProgress({ current: captured.length, total: targetFrames });
              if (captured.length < targetFrames) {
                setStatusText(
                  mode === "register"
                    ? `Отлично! Кадр ${captured.length} из ${targetFrames} — не двигайтесь`
                    : `Лицо найдено (${captured.length}/${targetFrames}) — секунду…`,
                );
                await new Promise((r) => setTimeout(r, mode === "register" ? 280 : 350));
              }
            } else {
              setFaceDetected(false);
              setStatusText("Поместите лицо в овал при хорошем освещении");
              await new Promise((r) => setTimeout(r, 180));
            }
          } else {
            await new Promise((r) => setTimeout(r, 120));
          }
        }

        if (cancelledRef.current) return;

        if (captured.length < targetFrames) {
          throw new Error("Не удалось чётко распознать лицо. Повернитесь к свету, снимите очки или маску и повторите");
        }

        stopCamera();
        setPhase("submitting");
        setStatusText(mode === "register" ? "Сохраняем эталон лица…" : "Сверяем лицо с базой…");

        const result: FaceScanResult =
          mode === "register"
            ? { descriptor: averageDescriptors(captured) }
            : { descriptor: captured[0], descriptor2: captured[1] };

        await onCapturedRef.current(result);
      } catch (err) {
        if (cancelledRef.current) return;
        stopCamera();
        setCameraReady(false);
        const errMsg = err instanceof Error ? err.message : String(err);
        setPhase("error");
        setError(errMsg);
        void logTelemetry({
          level: "warn",
          eventName: "face.scan_error",
          message: errMsg,
          metadata: { mode, attempt },
        });
      }
    };

    void run();

    return () => {
      cancelledRef.current = true;
      stopCamera();
    };
  }, [attempt, mode]);

  const pct = progress.total > 0 ? Math.round((progress.current / progress.total) * 100) : 0;
  const showBlockingOverlay =
    phase === "submitting" || (phase === "starting_camera" && !cameraReady);
  const errorHeading = mode === "register" ? "Не удалось сохранить лицо" : "Не получилось узнать вас";

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#E7EAF0]/95 sm:p-4 dark:bg-[#040814]/95"
    >
      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        className="flex h-full w-full max-w-[420px] flex-col overflow-y-auto bg-gradient-to-b from-[#2A57EC] via-[#3D6EF5] via-[22%] to-white px-5 pb-[calc(env(safe-area-inset-bottom,0px)+24px)] pt-[calc(env(safe-area-inset-top,0px)+20px)] sm:h-auto sm:max-h-[92dvh] sm:rounded-[38px] sm:py-6 sm:shadow-[0_24px_70px_rgba(16,24,48,0.22)] dark:from-[#1E42BD] dark:via-[#183391] dark:to-[#070d1c]"
      >
        {/* Top Header */}
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => {
              stopCamera();
              onCancel();
            }}
            aria-label="Назад"
            className="sm flex h-11 w-11 shrink-0 items-center justify-center rounded-full border-0 bg-white/20 p-0 text-white hover:bg-white/30"
          >
            <ArrowLeft className="h-5 w-5" />
          </button>
          <div className="min-w-0 flex-1 text-white">
            <h2 className="m-0 truncate text-[20px] font-bold leading-tight">
              {phase === "error" ? errorHeading : title}
            </h2>
            <p className="m-0 mt-0.5 truncate text-[13px] text-[#DCE5FF]">
              {phase === "error"
                ? `Попытка ${Math.min(attempt, 3)} из 3`
                : subtitle || "Держите телефон прямо перед лицом"}
            </p>
          </div>
        </div>

        {/* 03-face-scan view — <video> всегда смонтирован (скрываем через hidden), чтобы не ломать ref при повторе */}
        <div className={phase === "error" ? "hidden" : "mt-5 flex flex-1 flex-col items-center"}>
          {/* Rounded 28px Camera Viewfinder */}
          <div className="relative aspect-[3/4] w-full max-w-[330px] overflow-hidden rounded-[28px] bg-[#111318] shadow-[0_18px_40px_rgba(16,35,120,0.24)]">
            <video
              ref={videoRef}
              playsInline
              muted
              autoPlay
              className="h-full w-full -scale-x-100 object-cover"
            />

            {/* Breathing Oval Guide */}
            <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
              <div
                className={`h-[66%] w-[64%] rounded-[50%] border-[3.5px] transition-colors duration-200 ${
                  faceDetected || phase === "submitting"
                    ? "border-[#1F9D5B] shadow-[0_0_0_9999px_rgba(17,19,24,0.44)]"
                    : "cg-breathe border-white/95 shadow-[0_0_0_9999px_rgba(17,19,24,0.52)]"
                }`}
              />
            </div>

            {/* Blocking overlay only while camera itself is opening or while submitting to server */}
            {showBlockingOverlay && (
              <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-[#111318]/70 px-5 text-center text-white backdrop-blur-sm">
                <Loader2 className="h-9 w-9 animate-spin text-white" />
                <span className="text-[15px] font-medium">{statusText}</span>
              </div>
            )}

            {/* Non-blocking Bottom Pill while models warm up (live camera already visible!) */}
            {phase === "loading_models" && cameraReady && (
              <div className="absolute inset-x-4 bottom-4 flex flex-col items-center gap-2">
                <div className="inline-flex items-center gap-2 rounded-full bg-[#111318]/80 px-4 py-2 text-[14px] font-medium text-white backdrop-blur-sm">
                  <Loader2 className="h-4 w-4 shrink-0 animate-spin text-[#60A5FA]" />
                  <span>{statusText}</span>
                </div>
              </div>
            )}

            {/* Bottom Pill Prompt while scanning */}
            {phase === "scanning" && (
              <div className="absolute inset-x-4 bottom-4 flex flex-col items-center gap-2">
                <div className="inline-flex items-center gap-2 rounded-full bg-[#111318]/80 px-4 py-2 text-[14px] font-medium text-white backdrop-blur-sm">
                  {faceDetected ? (
                    <CheckCircle2 className="h-4 w-4 shrink-0 text-[#34D399]" />
                  ) : (
                    <Camera className="h-4 w-4 shrink-0 text-white" />
                  )}
                  <span>{statusText}</span>
                </div>
                <div className="h-1.5 w-36 overflow-hidden rounded-full bg-white/25">
                  <div
                    className="h-full rounded-full bg-[#1F9D5B] transition-all duration-300"
                    style={{ width: `${Math.max(12, pct)}%` }}
                  />
                </div>
              </div>
            )}
          </div>

          {/* 3-step Progress Bar */}
          <div className="mt-5 grid w-full max-w-[330px] grid-cols-3 gap-2">
            <div className="flex flex-col items-center gap-1.5">
              <div className="h-1.5 w-full rounded-full bg-[#1F9D5B]" />
              <span className="inline-flex items-center gap-1 text-[13px] font-semibold text-[#14532D] dark:text-emerald-400">
                <Check className="h-3.5 w-3.5" />
                {mode === "register" ? "Камера" : "Место"}
              </span>
            </div>
            <div className="flex flex-col items-center gap-1.5">
              <div
                className={`h-1.5 w-full rounded-full ${
                  phase === "submitting" ? "bg-[#1F9D5B]" : "bg-[#2D5BEF]"
                }`}
              />
              <span className="text-[13px] font-semibold text-[#2D5BEF] dark:text-blue-400">Лицо</span>
            </div>
            <div className="flex flex-col items-center gap-1.5">
              <div
                className={`h-1.5 w-full rounded-full ${
                  phase === "submitting" ? "bg-[#2D5BEF]" : "bg-[#E4E7EE] dark:bg-slate-700"
                }`}
              />
              <span className="text-[13px] font-medium text-[#5A606C] dark:text-slate-400">Готово</span>
            </div>
          </div>

          {/* Bottom link */}
          <div className="mt-auto pt-5 text-center">
            <button
              type="button"
              onClick={() => {
                stopCamera();
                setCameraReady(false);
                setPhase("error");
                setError(
                  mode === "register"
                    ? "Повернитесь лицом к свету, снимите очки или маску и попробуйте ещё раз."
                    : "Если камера не срабатывает, воспользуйтесь подсказками или попросите администратора отметить приход вручную.",
                );
              }}
              className="link text-[15px] font-semibold"
            >
              Не получается?
            </button>
          </div>
        </div>

        {/* 04-scan-failed view */}
        {phase === "error" && (
          <div className="mt-5 flex flex-1 flex-col gap-4">
            <div className="flex flex-col items-center rounded-[26px] border-2 border-dashed border-[#F06A1D] bg-[#FFF1E8] px-5 py-6 text-center dark:border-orange-500/70 dark:bg-orange-950/35">
              <div className="flex h-14 w-14 items-center justify-center rounded-full bg-white text-[#F06A1D] shadow-sm dark:bg-slate-900">
                <AlertCircle className="h-7 w-7" />
              </div>
              <div className="mt-3 text-[19px] font-bold text-[#111318] dark:text-white">
                {errorHeading}
              </div>
              <p className="mb-0 mt-1.5 text-[14px] leading-relaxed text-[#7A3410] dark:text-orange-200">
                {error}
              </p>
              <span className="mt-3 inline-flex items-center rounded-full bg-white px-3 py-1 text-[13px] font-semibold text-[#9A3A08] dark:bg-slate-900 dark:text-orange-300">
                Попытка {Math.min(attempt, 3)} из 3
              </span>
            </div>

            {/* 3 Tips Card */}
            <div className="cg-card p-4">
              <div className="mb-3 text-[15px] font-semibold text-[#111318] dark:text-white">
                Что может помочь
              </div>
              <div className="space-y-2.5 text-[14px] text-[#3A3F4B] dark:text-slate-300">
                <div className="flex items-center gap-3">
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[12px] bg-[#EEF2FE] text-[#2D5BEF] dark:bg-blue-950/60 dark:text-blue-300">
                    <Sun className="h-4 w-4" />
                  </span>
                  <span>Встаньте лицом к свету (не спиной к окну)</span>
                </div>
                <div className="flex items-center gap-3">
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[12px] bg-[#EEF2FE] text-[#2D5BEF] dark:bg-blue-950/60 dark:text-blue-300">
                    <Eye className="h-4 w-4" />
                  </span>
                  <span>Снимите очки или маску на пару секунд</span>
                </div>
                <div className="flex items-center gap-3">
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[12px] bg-[#EEF2FE] text-[#2D5BEF] dark:bg-blue-950/60 dark:text-blue-300">
                    <Smartphone className="h-4 w-4" />
                  </span>
                  <span>Держите телефон на уровне глаз</span>
                </div>
              </div>
            </div>

            <div className="mt-auto flex flex-col gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => {
                  setError(null);
                  setPhase("starting_camera");
                  setStatusText("Включаем фронтальную камеру…");
                  setAttempt((n) => n + 1);
                }}
                className="primary h-[62px] w-full rounded-[22px] text-[18px] font-semibold"
              >
                <RefreshCw className="h-5 w-5" />
                Попробовать ещё раз
              </button>

              {onRequestManual && mode === "verify" && (
                <button
                  type="button"
                  onClick={() => {
                    stopCamera();
                    onRequestManual(error || "Камера не распознала лицо");
                  }}
                  className="h-[54px] w-full rounded-[18px] border-0 bg-[#111318] text-[15px] font-semibold text-white hover:bg-[#232732] dark:bg-slate-800"
                >
                  Попросить администратора отметить
                </button>
              )}

              <button
                type="button"
                onClick={() => {
                  stopCamera();
                  onCancel();
                }}
                className="secondary h-[48px] w-full rounded-[16px] text-[15px]"
              >
                Вернуться назад
              </button>
            </div>
          </div>
        )}
      </motion.div>
    </motion.div>
  );
}
