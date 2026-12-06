// Чистая математика для проверки 128-мерных векторов лица (FaceNet / face-api).
// Совместима с Deno Edge Runtime и Node.js 24 для модульных тестов.

export const FACE_DESCRIPTOR_LENGTH = 128;
export const FACE_MATCH_THRESHOLD = 0.52;
export const FACE_FRAME_MAX_THRESHOLD = 0.56;
export const MIN_LIVE_FRAME_DELTA = 0.002;
export const MAX_LIVE_FRAME_DELTA = 0.45;

export function l2Norm(vec: number[]): number {
  let sum = 0;
  for (let i = 0; i < vec.length; i++) sum += vec[i] * vec[i];
  return Math.sqrt(sum);
}

export function validateDescriptor(raw: unknown): number[] {
  if (!Array.isArray(raw) || raw.length !== FACE_DESCRIPTOR_LENGTH) {
    throw new Error("INVALID_DESCRIPTOR_LENGTH");
  }
  const out = new Array<number>(FACE_DESCRIPTOR_LENGTH);
  for (let i = 0; i < FACE_DESCRIPTOR_LENGTH; i++) {
    const val = Number(raw[i]);
    if (!Number.isFinite(val) || Math.abs(val) > 10) {
      throw new Error("INVALID_DESCRIPTOR_VALUE");
    }
    out[i] = val;
  }
  const norm = l2Norm(out);
  if (norm < 0.2 || norm > 5.0) {
    throw new Error("INVALID_DESCRIPTOR_NORM");
  }
  return out;
}

export function euclideanDistance(a: number[], b: number[]): number {
  if (a.length !== FACE_DESCRIPTOR_LENGTH || b.length !== FACE_DESCRIPTOR_LENGTH) {
    throw new Error("INVALID_DESCRIPTOR_LENGTH");
  }
  let sum = 0;
  for (let i = 0; i < FACE_DESCRIPTOR_LENGTH; i++) {
    const diff = a[i] - b[i];
    sum += diff * diff;
  }
  return Math.sqrt(sum);
}

export function cosineSimilarityPercent(a: number[], b: number[]): number {
  if (a.length !== FACE_DESCRIPTOR_LENGTH || b.length !== FACE_DESCRIPTOR_LENGTH) {
    return 0;
  }
  let dot = 0;
  let normA = 0;
  let normB = 0;
  for (let i = 0; i < FACE_DESCRIPTOR_LENGTH; i++) {
    dot += a[i] * b[i];
    normA += a[i] * a[i];
    normB += b[i] * b[i];
  }
  if (normA === 0 || normB === 0) return 0;
  const cos = dot / (Math.sqrt(normA) * Math.sqrt(normB));
  return Math.round(Math.max(0, Math.min(100, cos * 100)));
}

export interface FaceVerificationOutcome {
  matched: boolean;
  distance: number;
  similarity: number;
  frameDelta: number | null;
}

/**
 * Сверяет живой кадр (и опционально второй кадр для проверки живого видеопотока)
 * с эталонным вектором лица из базы данных.
 */
export function verifyFaceDescriptors(params: {
  stored: number[];
  live1: number[];
  live2?: number[] | null;
  requireTwoLiveFrames?: boolean;
}): FaceVerificationOutcome {
  const d1 = euclideanDistance(params.stored, params.live1);
  if (params.live2) {
    const d2 = euclideanDistance(params.stored, params.live2);
    const frameDelta = euclideanDistance(params.live1, params.live2);
    if (frameDelta < MIN_LIVE_FRAME_DELTA) {
      throw new Error("STATIC_FRAME_DETECTED");
    }
    if (frameDelta > MAX_LIVE_FRAME_DELTA) {
      throw new Error("FACE_MOVED_TOO_MUCH");
    }
    const avgDist = (d1 + d2) / 2;
    const matched =
      avgDist <= FACE_MATCH_THRESHOLD &&
      d1 <= FACE_FRAME_MAX_THRESHOLD &&
      d2 <= FACE_FRAME_MAX_THRESHOLD;
    const sim = Math.round(
      (cosineSimilarityPercent(params.stored, params.live1) +
        cosineSimilarityPercent(params.stored, params.live2)) /
        2,
    );
    return {
      matched,
      distance: Number(avgDist.toFixed(4)),
      similarity: sim,
      frameDelta: Number(frameDelta.toFixed(4)),
    };
  }

  if (params.requireTwoLiveFrames) {
    throw new Error("SECOND_FRAME_REQUIRED");
  }

  return {
    matched: d1 <= FACE_MATCH_THRESHOLD,
    distance: Number(d1.toFixed(4)),
    similarity: cosineSimilarityPercent(params.stored, params.live1),
    frameDelta: null,
  };
}
