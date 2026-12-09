import { supabase } from "./supabase";
import { detectPlatform } from "./telemetry";
import type { AttendanceLog, EventType, FaceProfile } from "./types";

type FaceApiModule = typeof import("@vladmandic/face-api");

let faceApiPromise: Promise<FaceApiModule> | null = null;
let modelsLoadedPromise: Promise<FaceApiModule> | null = null;
let detectorOptionsCache: InstanceType<FaceApiModule["TinyFaceDetectorOptions"]> | null = null;
let edgeWarmupSent = false;

function getModelsBaseUrl(): string {
  const base = (import.meta.env.BASE_URL || "/").replace(/\/$/, "");
  return `${base}/models`;
}

function yieldFrame(): Promise<void> {
  if (typeof window === "undefined") return Promise.resolve();
  return new Promise((resolve) => {
    if (typeof window.requestAnimationFrame === "function") {
      window.requestAnimationFrame(() => window.setTimeout(resolve, 0));
    } else {
      window.setTimeout(resolve, 0);
    }
  });
}

export async function loadFaceModels(): Promise<FaceApiModule> {
  if (!modelsLoadedPromise) {
    modelsLoadedPromise = (async () => {
      if (!faceApiPromise) {
        faceApiPromise = import("@vladmandic/face-api");
      }
      const faceapi = await faceApiPromise;
      const modelUrl = getModelsBaseUrl();
      await Promise.all([
        faceapi.nets.tinyFaceDetector.loadFromUri(modelUrl),
        faceapi.nets.faceLandmark68TinyNet.loadFromUri(modelUrl),
        faceapi.nets.faceRecognitionNet.loadFromUri(modelUrl),
      ]);

      detectorOptionsCache = new faceapi.TinyFaceDetectorOptions({
        inputSize: 224,
        scoreThreshold: 0.45,
      });

      // Пошагово прогреваем WebGL-шейдеры ВСЕХ ТРЁХ нейросетей (включая ResNet-34 faceRecognitionNet),
      // уступая кадры браузеру, чтобы первый реальный кадр с лица не вызывал фриз камеры на 3–5 секунд.
      try {
        if (typeof document !== "undefined") {
          const warmup = document.createElement("canvas");
          warmup.width = 150;
          warmup.height = 150;
          const ctx = warmup.getContext("2d");
          if (ctx) {
            ctx.fillStyle = "#808080";
            ctx.fillRect(0, 0, 150, 150);
            await yieldFrame();
            await faceapi.detectSingleFace(warmup, detectorOptionsCache);
            await yieldFrame();
            await faceapi.nets.faceLandmark68TinyNet.detectLandmarks(warmup);
            await yieldFrame();
            await faceapi.nets.faceRecognitionNet.computeFaceDescriptor(warmup);
          }
        }
      } catch {
        // прогрев опционален — при ошибке рабочее распознавание продолжится штатно
      }

      return faceapi;
    })().catch((err) => {
      modelsLoadedPromise = null;
      detectorOptionsCache = null;
      throw err;
    });
  }
  return modelsLoadedPromise;
}

/** Фоновый прогрев моделей распознавания без блокировки UI */
export function preloadFaceModels(): void {
  if (modelsLoadedPromise || typeof window === "undefined") return;
  const start = () => {
    void loadFaceModels().catch(() => {
      // ошибки фоновой предзагрузки обработаются при открытии камеры
    });
  };
  const win = window as Window & {
    requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number;
  };
  if (typeof win.requestIdleCallback === "function") {
    win.requestIdleCallback(start, { timeout: 1200 });
  } else {
    window.setTimeout(start, 200);
  }
}

/** Снимает кадр видео на компактный 2D-canvas (до 320px) — исключает баги WebGL+HTMLVideoElement на iOS Safari */
export function snapshotVideoToCanvas(
  video: HTMLVideoElement,
  canvas: HTMLCanvasElement,
  maxWidth = 320,
): boolean {
  const vw = video.videoWidth;
  const vh = video.videoHeight;
  if (!vw || !vh || video.readyState < 2 || video.ended) return false;
  const scale = Math.min(1, maxWidth / Math.max(vw, vh));
  const w = Math.max(64, Math.round(vw * scale));
  const h = Math.max(64, Math.round(vh * scale));
  if (canvas.width !== w || canvas.height !== h) {
    canvas.width = w;
    canvas.height = h;
  }
  const ctx = canvas.getContext("2d", { willReadFrequently: false });
  if (!ctx) return false;
  ctx.drawImage(video, 0, 0, w, h);
  return true;
}

export async function detectSingleFaceDescriptor(
  input: HTMLVideoElement | HTMLImageElement | HTMLCanvasElement,
): Promise<{ descriptor: number[]; score: number } | null> {
  const faceapi = await loadFaceModels();
  const options =
    detectorOptionsCache ??
    new faceapi.TinyFaceDetectorOptions({
      inputSize: 224,
      scoreThreshold: 0.45,
    });
  const result = await faceapi
    .detectSingleFace(input, options)
    .withFaceLandmarks(true)
    .withFaceDescriptor();

  if (!result || !result.descriptor || result.descriptor.length !== 128) {
    return null;
  }
  return {
    descriptor: Array.from(result.descriptor, (n) => Number(n.toFixed(6))),
    score: result.detection.score,
  };
}

export function averageDescriptors(vectors: number[][]): number[] {
  if (vectors.length === 0) throw new Error("Нет кадров лица");
  const len = vectors[0].length;
  const out = new Array<number>(len).fill(0);
  for (const vec of vectors) {
    for (let i = 0; i < len; i++) out[i] += vec[i];
  }
  for (let i = 0; i < len; i++) {
    out[i] = Number((out[i] / vectors.length).toFixed(6));
  }
  return out;
}

export async function extractFaceDescriptorFromFile(file: File): Promise<number[]> {
  if (file.size > 10 * 1024 * 1024) {
    throw new Error("Фото слишком большое (максимум 10 МБ)");
  }
  if (!file.type.startsWith("image/")) {
    throw new Error("Выберите изображение (.jpg, .png, .webp)");
  }

  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error("Не удалось прочитать изображение"));
      el.src = url;
    });

    const maxDim = 900;
    const scale = Math.min(1, maxDim / Math.max(img.naturalWidth || 1, img.naturalHeight || 1));
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(img.naturalWidth * scale));
    canvas.height = Math.max(1, Math.round(img.naturalHeight * scale));
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("Не удалось подготовить изображение");
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);

    const detected = await detectSingleFaceDescriptor(canvas);
    if (!detected) {
      throw new Error("Лицо на фото не найдено. Загрузите чёткое фото анфас при хорошем освещении");
    }
    return detected.descriptor;
  } finally {
    URL.revokeObjectURL(url);
  }
}

async function invokeFaceVerify<T>(body: Record<string, unknown>): Promise<T> {
  const { data, error } = await supabase.functions.invoke("face-verify", { body });
  if (error) {
    let message = error.message;
    try {
      const ctx = (error as { context?: Response }).context;
      if (ctx && typeof ctx.json === "function") {
        const parsed = (await ctx.json()) as { message?: string; error?: string };
        if (parsed?.message || parsed?.error) message = parsed.message ?? parsed.error!;
      }
    } catch {
      // ignore json parse failure
    }
    throw new Error(message);
  }
  if (data && typeof data === "object" && "error" in data) {
    const d = data as { error: string; message?: string };
    throw new Error(d.message ?? d.error);
  }
  return data as T;
}

export async function fetchFaceProfileStatus(): Promise<FaceProfile | null> {
  // Быстрое чтение через PostgREST + RLS (~40 мс без холодного старта Edge Function);
  // поле descriptor защищено column-level GRANT и никогда не передаётся клиенту.
  try {
    const { data: sessionData } = await supabase.auth.getSession();
    const uid = sessionData.session?.user?.id;
    if (uid) {
      const { data, error } = await supabase
        .from("user_face_profiles")
        .select("id, user_id, school_id, device_label, registered_by, created_at, updated_at, last_used_at")
        .eq("user_id", uid)
        .maybeSingle();
      if (!error) {
        if (!data && !edgeWarmupSent) {
          // У нового пользователя ещё нет эталона — тихо прогреваем контейнер Edge Function к моменту сохранения
          edgeWarmupSent = true;
          void invokeFaceVerify<{ profile: FaceProfile | null }>({ action: "status" }).catch(() => {});
        }
        return (data as FaceProfile | null) ?? null;
      }
    }
  } catch {
    // fallback на Edge Function ниже
  }

  const res = await invokeFaceVerify<{ profile: FaceProfile | null }>({ action: "status" });
  return res.profile ?? null;
}

export async function registerFaceProfile(
  descriptor: number[],
  options: { userId?: string; deviceLabel?: string } = {},
): Promise<FaceProfile> {
  const res = await invokeFaceVerify<{ ok: true; profile: FaceProfile }>({
    action: "register",
    descriptor,
    device_label: options.deviceLabel ?? `${detectPlatform()} • Камера`,
    ...(options.userId ? { user_id: options.userId } : {}),
  });
  return res.profile;
}

export async function verifyFaceOnly(
  descriptor: number[],
  descriptor2?: number[] | null,
): Promise<{ similarity: number; distance: number; device_label: string }> {
  return invokeFaceVerify<{ ok: true; similarity: number; distance: number; device_label: string }>({
    action: "verify_only",
    descriptor,
    ...(descriptor2 ? { descriptor_2: descriptor2 } : {}),
  });
}

export async function verifyFaceAndCheckIn(params: {
  eventType: EventType;
  lat: number;
  lng: number;
  descriptor: number[];
  descriptor2: number[];
}): Promise<{ log: AttendanceLog; similarity: number; distance: number; device_label: string }> {
  return invokeFaceVerify<{
    ok: true;
    log: AttendanceLog;
    similarity: number;
    distance: number;
    device_label: string;
  }>({
    action: "verify_and_checkin",
    event_type: params.eventType,
    lat: params.lat,
    lng: params.lng,
    is_mocked: false,
    descriptor: params.descriptor,
    descriptor_2: params.descriptor2,
  });
}

export async function resetUserFaceProfile(userId?: string): Promise<void> {
  await invokeFaceVerify<{ ok: true }>({
    action: "reset_face",
    ...(userId ? { user_id: userId } : {}),
  });
}
