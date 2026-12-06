import { useEffect, useRef, useState } from "react";
import { motion } from "framer-motion";
import { AlertCircle, Camera, CheckCircle2, Loader2, RefreshCw, ScanFace, X } from "lucide-react";
import { averageDescriptors, detectSingleFaceDescriptor, loadFaceModels } from "../faceAuth";

export type FaceScanMode = "register" | "verify";

export interface FaceScanResult {
  descriptor: number[];
  descriptor2?: number[];
}

export function FaceScannerModal({
  mode,
  title,
  subtitle,
  onCancel,
  onCaptured,
}: {
  mode: FaceScanMode;
  title: string;
  subtitle?: string;
  onCancel: () => void;
  onCaptured: (result: FaceScanResult) => Promise<void> | void;
}) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const cancelledRef = useRef(false);

  const [phase, setPhase] = useState<"loading_models" | "starting_camera" | "scanning" | "submitting" | "error">(
    "loading_models",
  );
  const [statusText, setStatusText] = useState("Загружаем модуль распознавания лица…");
  const [faceDetected, setFaceDetected] = useState(false);
  const [progress, setProgress] = useState({ current: 0, total: mode === "register" ? 3 : 2 });
  const [error, setError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);

  const stopCamera = () => {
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
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
  };

  useEffect(() => {
    cancelledRef.current = false;
    const targetFrames = mode === "register" ? 3 : 2;
    setProgress({ current: 0, total: targetFrames });
    setFaceDetected(false);
    setError(null);

    const run = async () => {
      try {
        if (!navigator.mediaDevices || typeof navigator.mediaDevices.getUserMedia !== "function") {
          throw new Error("Камера недоступна в этом браузере. Откройте сайт по HTTPS в Safari или Chrome");
        }

        setPhase("loading_models");
        setStatusText("Подготавливаем распознавание лица (1–3 сек)…");
        await loadFaceModels();
        if (cancelledRef.current) return;

        setPhase("starting_camera");
        setStatusText("Включаем фронтальную камеру…");
        let stream: MediaStream;
        try {
          stream = await navigator.mediaDevices.getUserMedia({
            video: {
              facingMode: { ideal: "user" },
              width: { ideal: 640 },
              height: { ideal: 480 },
            },
            audio: false,
          });
        } catch (camErr) {
          const name = (camErr as DOMException)?.name ?? "";
          if (name === "NotAllowedError" || name === "PermissionDeniedError") {
            throw new Error("Нет доступа к камере. Разрешите доступ к камере в настройках браузера и повторите");
          }
          if (name === "NotFoundError" || name === "DevicesNotFoundError") {
            throw new Error("На этом устройстве не найдена фронтальная камера");
          }
          throw new Error("Не удалось запустить камеру. Закройте другие приложения с камерой и повторите");
        }

        if (cancelledRef.current) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }

        streamRef.current = stream;
        const video = videoRef.current;
        if (!video) return;
        video.srcObject = stream;
        await video.play();
        if (cancelledRef.current) return;

        setPhase("scanning");
        setStatusText(
          mode === "register"
            ? "Посмотрите прямо в камеру — сохраняем эталон лица…"
            : "Посмотрите в камеру — сверяем лицо с базой…",
        );

        const captured: number[][] = [];
        const deadline = Date.now() + 25_000;

        while (!cancelledRef.current && captured.length < targetFrames && Date.now() < deadline) {
          if (video.readyState >= 2 && video.videoWidth > 0 && video.videoHeight > 0) {
            const detected = await detectSingleFaceDescriptor(video);
            if (cancelledRef.current) return;

            if (detected) {
              setFaceDetected(true);
              captured.push(detected.descriptor);
              setProgress({ current: captured.length, total: targetFrames });
              if (captured.length < targetFrames) {
                setStatusText(
                  mode === "register"
                    ? `Отлично! Кадр ${captured.length} из ${targetFrames} — держите лицо в овале…`
                    : `Лицо найдено (${captured.length}/${targetFrames}) — не двигайтесь резко…`,
                );
                // Пауза между кадрами гарантирует получение двух разных живых кадров видеопотока
                await new Promise((r) => setTimeout(r, 420));
              }
            } else {
              setFaceDetected(false);
              setStatusText("Поместите лицо в центр овала при хорошем освещении");
              await new Promise((r) => setTimeout(r, 220));
            }
          } else {
            await new Promise((r) => setTimeout(r, 150));
          }
        }

        if (cancelledRef.current) return;

        if (captured.length < targetFrames) {
          throw new Error("Не удалось чётко распознать лицо. Повернитесь к свету, снимите маску/очки и повторите");
        }

        stopCamera();
        setPhase("submitting");
        setStatusText(mode === "register" ? "Сохраняем профиль лица в базе…" : "Сверяем лицо с базой на сервере…");

        const result: FaceScanResult =
          mode === "register"
            ? { descriptor: averageDescriptors(captured) }
            : { descriptor: captured[0], descriptor2: captured[1] };

        await onCaptured(result);
      } catch (err) {
        if (cancelledRef.current) return;
        stopCamera();
        setPhase("error");
        setError(err instanceof Error ? err.message : String(err));
      }
    };

    void run();

    return () => {
      cancelledRef.current = true;
      stopCamera();
    };
  }, [attempt, mode]);

  const pct = progress.total > 0 ? Math.round((progress.current / progress.total) * 100) : 0;

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      className="modal-backdrop"
      onClick={() => {
        stopCamera();
        onCancel();
      }}
    >
      <motion.div
        initial={{ opacity: 0, scale: 0.96, y: 12 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        transition={{ type: "spring", stiffness: 360, damping: 28 }}
        className="modal !max-w-md overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="modal-header">
          <h2 className="flex items-center gap-2">
            <ScanFace className="h-5 w-5 text-blue-600 dark:text-blue-400" />
            <span>{title}</span>
          </h2>
          <button
            type="button"
            className="sm"
            onClick={() => {
              stopCamera();
              onCancel();
            }}
            aria-label="Закрыть камеру"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {subtitle && <p className="muted -mt-2 mb-3 text-xs">{subtitle}</p>}

        {/* Область видео с овальной рамкой для лица */}
        <div className="relative mx-auto aspect-[3/4] w-full max-w-[320px] overflow-hidden rounded-2xl bg-slate-950 shadow-inner">
          <video
            ref={videoRef}
            playsInline
            muted
            autoPlay
            className="h-full w-full -scale-x-100 object-cover"
          />

          {/* Овальный прицел */}
          <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
            <div
              className={`h-[68%] w-[64%] rounded-[50%] border-[3px] transition-colors duration-200 ${
                phase === "error"
                  ? "border-rose-500 shadow-[0_0_0_9999px_rgba(2,6,23,0.62)]"
                  : faceDetected || phase === "submitting"
                    ? "border-emerald-400 shadow-[0_0_0_9999px_rgba(2,6,23,0.52)]"
                    : "border-blue-400/90 shadow-[0_0_0_9999px_rgba(2,6,23,0.58)]"
              }`}
            />
          </div>

          {/* Оверлей загрузки / отправки */}
          {(phase === "loading_models" || phase === "starting_camera" || phase === "submitting") && (
            <div className="absolute inset-0 flex flex-col items-center justify-center gap-2.5 bg-slate-950/70 px-4 text-center text-white backdrop-blur-sm">
              <Loader2 className="h-8 w-8 animate-spin text-blue-400" />
              <div className="text-xs font-medium">{statusText}</div>
            </div>
          )}

          {/* Прогресс-бейдж внизу видео */}
          {phase === "scanning" && (
            <div className="absolute inset-x-3 bottom-3 rounded-xl bg-slate-950/80 px-3 py-2 text-center text-xs text-white backdrop-blur-sm">
              <div className="flex items-center justify-center gap-1.5 font-medium">
                {faceDetected ? (
                  <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-emerald-400" />
                ) : (
                  <Camera className="h-3.5 w-3.5 shrink-0 text-blue-400" />
                )}
                <span>{statusText}</span>
              </div>
              <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-slate-700">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-blue-500 to-emerald-400 transition-all duration-300"
                  style={{ width: `${Math.max(10, pct)}%` }}
                />
              </div>
            </div>
          )}
        </div>

        {phase === "error" && error && (
          <div role="alert" className="error mt-3 flex items-start gap-2 text-xs">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        <div className="modal-footer mt-4">
          {phase === "error" && (
            <button
              type="button"
              className="primary flex-1"
              onClick={() => setAttempt((n) => n + 1)}
            >
              <RefreshCw className="h-4 w-4" />
              Повторить
            </button>
          )}
          <button
            type="button"
            className={phase === "error" ? "" : "w-full"}
            onClick={() => {
              stopCamera();
              onCancel();
            }}
          >
            Отмена
          </button>
        </div>
      </motion.div>
    </motion.div>
  );
}
