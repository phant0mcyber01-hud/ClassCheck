import test from "node:test";
import assert from "node:assert/strict";
import {
  bytesToBase64Url,
  derToP1363,
  parseAuthenticatorData,
  sha256,
  verifyAssertionSignature,
} from "../../supabase/functions/webauthn-passkey/crypto.ts";

function buildAuthData(rpId, flags, signCount) {
  return sha256(new TextEncoder().encode(rpId)).then((rpHash) => {
    const out = new Uint8Array(37);
    out.set(rpHash, 0);
    out[32] = flags;
    const view = new DataView(out.buffer);
    view.setUint32(33, signCount, false);
    return out;
  });
}

function p1363ToDer(sig) {
  const trimInt = (slice) => {
    let i = 0;
    while (i < slice.length - 1 && slice[i] === 0 && (slice[i + 1] & 0x80) === 0) i++;
    const s = slice.slice(i);
    return (s[0] & 0x80) !== 0 ? new Uint8Array([0, ...s]) : s;
  };
  const r = trimInt(sig.slice(0, 32));
  const s = trimInt(sig.slice(32, 64));
  const totalLen = 2 + r.length + 2 + s.length;
  return new Uint8Array([0x30, totalLen, 0x02, r.length, ...r, 0x02, s.length, ...s]);
}

test("derToP1363 и parseAuthenticatorData корректно разбирают байты WebAuthn", async () => {
  const sampleRaw = new Uint8Array(64).map((_, i) => i + 1);
  sampleRaw[0] = 0x8f; // провоцирует ведущий 0x00 в ASN.1
  const der = p1363ToDer(sampleRaw);
  const back = derToP1363(der);
  assert.deepEqual(back, sampleRaw);

  const authData = await buildAuthData("phant0mcyber01-hud.github.io", 0x05, 42);
  const parsed = parseAuthenticatorData(authData);
  assert.equal(parsed.userPresent, true);
  assert.equal(parsed.userVerified, true);
  assert.equal(parsed.signCount, 42);
});

test("verifyAssertionSignature принимает валидную ECDSA P-256 подпись и отклоняет подмены", async () => {
  const keyPair = await crypto.subtle.generateKey(
    { name: "ECDSA", namedCurve: "P-256" },
    true,
    ["sign", "verify"],
  );
  const spkiBuf = await crypto.subtle.exportKey("spki", keyPair.publicKey);
  const publicKeySpki = bytesToBase64Url(new Uint8Array(spkiBuf));

  const rpId = "phant0mcyber01-hud.github.io";
  const challenge = "test-challenge-token-abc";
  const clientDataObj = {
    type: "webauthn.get",
    challenge,
    origin: "https://phant0mcyber01-hud.github.io",
  };
  const clientDataJSON = new TextEncoder().encode(JSON.stringify(clientDataObj));
  const authData = await buildAuthData(rpId, 0x05, 1);

  const clientHash = await sha256(clientDataJSON);
  const signedPayload = new Uint8Array(authData.length + clientHash.length);
  signedPayload.set(authData, 0);
  signedPayload.set(clientHash, authData.length);

  const rawSig = new Uint8Array(
    await crypto.subtle.sign(
      { name: "ECDSA", hash: "SHA-256" },
      keyPair.privateKey,
      signedPayload,
    ),
  );
  const derSig = p1363ToDer(rawSig);

  // 1. Валидная подпись проходит
  const res = await verifyAssertionSignature({
    publicKeySpki,
    alg: -7,
    authenticatorData: authData,
    clientDataJSON,
    signature: derSig,
    expectedChallenge: challenge,
    expectedRpId: rpId,
    prevSignCount: 0,
  });
  assert.equal(res.newSignCount, 1);

  // 2. Подмена challenge отклоняется
  await assert.rejects(
    verifyAssertionSignature({
      publicKeySpki,
      alg: -7,
      authenticatorData: authData,
      clientDataJSON,
      signature: derSig,
      expectedChallenge: "wrong-challenge",
      expectedRpId: rpId,
      prevSignCount: 0,
    }),
    /CHALLENGE_MISMATCH/,
  );

  // 3. Неверный домен отклоняется
  await assert.rejects(
    verifyAssertionSignature({
      publicKeySpki,
      alg: -7,
      authenticatorData: authData,
      clientDataJSON,
      signature: derSig,
      expectedChallenge: challenge,
      expectedRpId: "evil.example",
      prevSignCount: 0,
    }),
    /ORIGIN_RP_MISMATCH/,
  );

  // 4. Отсутствие User Verified (UV flag = 0x01 без 0x04) отклоняется
  const noUvAuthData = await buildAuthData(rpId, 0x01, 2);
  await assert.rejects(
    verifyAssertionSignature({
      publicKeySpki,
      alg: -7,
      authenticatorData: noUvAuthData,
      clientDataJSON,
      signature: derSig,
      expectedChallenge: challenge,
      expectedRpId: rpId,
      prevSignCount: 0,
    }),
    /USER_NOT_VERIFIED/,
  );

  // 5. Битая криптоподпись отклоняется
  const badSig = new Uint8Array(derSig);
  badSig[badSig.length - 1] ^= 0xff;
  await assert.rejects(
    verifyAssertionSignature({
      publicKeySpki,
      alg: -7,
      authenticatorData: authData,
      clientDataJSON,
      signature: badSig,
      expectedChallenge: challenge,
      expectedRpId: rpId,
      prevSignCount: 0,
    }),
    /INVALID_BIOMETRIC_SIGNATURE/,
  );
});
