import test from "node:test";
import assert from "node:assert/strict";
import {
  FACE_DESCRIPTOR_LENGTH,
  cosineSimilarityPercent,
  euclideanDistance,
  validateDescriptor,
  verifyFaceDescriptors,
} from "../../supabase/functions/face-verify/math.ts";

function makeVector(seed, noise = 0) {
  const vec = new Array(FACE_DESCRIPTOR_LENGTH);
  for (let i = 0; i < FACE_DESCRIPTOR_LENGTH; i++) {
    const base = Math.sin((i + 1) * seed) * 0.12;
    const jitter = noise ? Math.cos((i + 3) * (seed + 7)) * noise : 0;
    vec[i] = Number((base + jitter).toFixed(6));
  }
  return vec;
}

test("validateDescriptor принимает валидный 128-мерный вектор и отклоняет некорректные", () => {
  const good = makeVector(1.3);
  assert.equal(validateDescriptor(good).length, 128);

  assert.throws(() => validateDescriptor([1, 2, 3]), /INVALID_DESCRIPTOR_LENGTH/);
  assert.throws(() => validateDescriptor(new Array(128).fill(0)), /INVALID_DESCRIPTOR_NORM/);

  const withNaN = [...good];
  withNaN[10] = Number.NaN;
  assert.throws(() => validateDescriptor(withNaN), /INVALID_DESCRIPTOR_VALUE/);
});

test("verifyFaceDescriptors подтверждает совпадение живых кадров, отклоняет чужое лицо и статичный кадр", () => {
  const stored = makeVector(2.1);
  const live1 = makeVector(2.1, 0.015);
  const live2 = makeVector(2.1, 0.025);
  const stranger = makeVector(9.7);

  // 1. Два живых кадра того же человека проходят проверку
  const ok = verifyFaceDescriptors({
    stored,
    live1,
    live2,
    requireTwoLiveFrames: true,
  });
  assert.equal(ok.matched, true);
  assert.ok(ok.similarity >= 90);
  assert.ok(ok.frameDelta > 0.002);

  // 2. Чужое лицо отклоняется (matched = false)
  const wrong = verifyFaceDescriptors({
    stored,
    live1: stranger,
    live2: makeVector(9.7, 0.02),
    requireTwoLiveFrames: true,
  });
  assert.equal(wrong.matched, false);
  assert.ok(euclideanDistance(stored, stranger) > 0.52);
  assert.ok(cosineSimilarityPercent(stored, stranger) < 85);

  // 3. Два абсолютно одинаковых кадра (подмена статичным буфером) отклоняются
  assert.throws(
    () =>
      verifyFaceDescriptors({
        stored,
        live1,
        live2: [...live1],
        requireTwoLiveFrames: true,
      }),
    /STATIC_FRAME_DETECTED/,
  );

  // 4. Отсутствие второго кадра при requireTwoLiveFrames=true отклоняется
  assert.throws(
    () =>
      verifyFaceDescriptors({
        stored,
        live1,
        requireTwoLiveFrames: true,
      }),
    /SECOND_FRAME_REQUIRED/,
  );
});
