// Чистые криптографические утилиты WebAuthn (Web Crypto API) без сторонних зависимостей.
// Совместимы с Deno Edge Runtime и Node.js 24 для модульного тестирования.

export function bytesToBase64Url(bytes: Uint8Array): string {
  let bin = "";
  for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
  return btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

export function base64UrlToBytes(input: string): Uint8Array {
  const normalized = input.replace(/-/g, "+").replace(/_/g, "/");
  const pad = normalized.length % 4 === 0 ? "" : "=".repeat(4 - (normalized.length % 4));
  const bin = atob(normalized + pad);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

export function equalBytes(a: Uint8Array, b: Uint8Array): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a[i] ^ b[i];
  return diff === 0;
}

export interface ParsedAuthData {
  rpIdHash: Uint8Array;
  flags: number;
  userPresent: boolean;
  userVerified: boolean;
  attestedDataIncluded: boolean;
  signCount: number;
}

export function parseAuthenticatorData(authData: Uint8Array): ParsedAuthData {
  if (authData.length < 37) {
    throw new Error("INVALID_AUTH_DATA_LENGTH");
  }
  const rpIdHash = authData.slice(0, 32);
  const flags = authData[32];
  const view = new DataView(authData.buffer, authData.byteOffset, authData.byteLength);
  const signCount = view.getUint32(33, false);
  return {
    rpIdHash,
    flags,
    userPresent: (flags & 0x01) !== 0,
    userVerified: (flags & 0x04) !== 0,
    attestedDataIncluded: (flags & 0x40) !== 0,
    signCount,
  };
}

/**
 * Конвертирует ASN.1 DER подпись ECDSA (WebAuthn) в raw IEEE P1363 (64 байта r||s) для Web Crypto.
 */
export function derToP1363(der: Uint8Array): Uint8Array {
  if (der.length === 64) return der;
  let offset = 0;
  if (der[offset++] !== 0x30) throw new Error("INVALID_DER_SEQUENCE");

  let seqLen = der[offset++];
  if (seqLen & 0x80) {
    const numBytes = seqLen & 0x7f;
    seqLen = 0;
    for (let i = 0; i < numBytes; i++) seqLen = (seqLen << 8) | der[offset++];
  }

  const readInt32 = (): Uint8Array => {
    if (der[offset++] !== 0x02) throw new Error("INVALID_DER_INTEGER");
    const len = der[offset++];
    const slice = der.slice(offset, offset + len);
    offset += len;
    const out = new Uint8Array(32);
    if (slice.length > 32) {
      // Убираем ведущий нулевой байт знака
      const trimmed = slice.slice(slice.length - 32);
      out.set(trimmed, 0);
    } else {
      out.set(slice, 32 - slice.length);
    }
    return out;
  };

  const r = readInt32();
  const s = readInt32();
  const res = new Uint8Array(64);
  res.set(r, 0);
  res.set(s, 32);
  return res;
}

// Минимальный CBOR-декодер для резервного разбора attestationObject (если браузер не поддерживает getPublicKey())
function decodeCbor(buf: Uint8Array, start = 0): { value: unknown; next: number } {
  let offset = start;
  const initial = buf[offset++];
  const major = initial >> 5;
  const info = initial & 0x1f;

  const readUint = (bits: number): number => {
    if (bits < 24) return bits;
    if (bits === 24) return buf[offset++];
    if (bits === 25) {
      const v = (buf[offset] << 8) | buf[offset + 1];
      offset += 2;
      return v;
    }
    if (bits === 26) {
      const view = new DataView(buf.buffer, buf.byteOffset + offset, 4);
      offset += 4;
      return view.getUint32(0, false);
    }
    throw new Error("UNSUPPORTED_CBOR_INT");
  };

  if (major === 0) return { value: readUint(info), next: offset };
  if (major === 1) return { value: -1 - readUint(info), next: offset };
  if (major === 2) {
    const len = readUint(info);
    const val = buf.slice(offset, offset + len);
    return { value: val, next: offset + len };
  }
  if (major === 3) {
    const len = readUint(info);
    const val = new TextDecoder().decode(buf.slice(offset, offset + len));
    return { value: val, next: offset + len };
  }
  if (major === 4) {
    const len = readUint(info);
    const arr: unknown[] = [];
    for (let i = 0; i < len; i++) {
      const item = decodeCbor(buf, offset);
      arr.push(item.value);
      offset = item.next;
    }
    return { value: arr, next: offset };
  }
  if (major === 5) {
    const len = readUint(info);
    const map = new Map<unknown, unknown>();
    for (let i = 0; i < len; i++) {
      const k = decodeCbor(buf, offset);
      const v = decodeCbor(buf, k.next);
      map.set(k.value, v.value);
      offset = v.next;
    }
    return { value: map, next: offset };
  }
  if (major === 7) {
    if (info === 20) return { value: false, next: offset };
    if (info === 21) return { value: true, next: offset };
    if (info === 22 || info === 23) return { value: null, next: offset };
  }
  throw new Error(`UNSUPPORTED_CBOR_TYPE_${major}`);
}

function derLength(len: number): Uint8Array {
  if (len < 128) return new Uint8Array([len]);
  if (len < 256) return new Uint8Array([0x81, len]);
  return new Uint8Array([0x82, len >> 8, len & 0xff]);
}

function derWrap(tag: number, ...parts: Uint8Array[]): Uint8Array {
  const total = parts.reduce((acc, p) => acc + p.length, 0);
  const lenBytes = derLength(total);
  const out = new Uint8Array(1 + lenBytes.length + total);
  out[0] = tag;
  out.set(lenBytes, 1);
  let pos = 1 + lenBytes.length;
  for (const p of parts) {
    out.set(p, pos);
    pos += p.length;
  }
  return out;
}

function derInt(bytes: Uint8Array): Uint8Array {
  let start = 0;
  while (start < bytes.length - 1 && bytes[start] === 0 && (bytes[start + 1] & 0x80) === 0) {
    start++;
  }
  const sliced = bytes.slice(start);
  const needsZero = (sliced[0] & 0x80) !== 0;
  const payload = needsZero ? new Uint8Array([0, ...sliced]) : sliced;
  return derWrap(0x02, payload);
}

const EC_P256_SPKI_PREFIX = new Uint8Array([
  0x30, 0x59, 0x30, 0x13, 0x06, 0x07, 0x2a, 0x86, 0x48, 0xce, 0x3d, 0x02, 0x01,
  0x06, 0x08, 0x2a, 0x86, 0x48, 0xce, 0x3d, 0x03, 0x01, 0x07, 0x03, 0x42, 0x00,
]);

const RSA_ALGO_ID = new Uint8Array([
  0x30, 0x0d, 0x06, 0x09, 0x2a, 0x86, 0x48, 0x86, 0xf7, 0x0d, 0x01, 0x01, 0x01, 0x05, 0x00,
]);

export function extractSpkiFromAttestation(attestationObjectBytes: Uint8Array): {
  spkiBase64Url: string;
  alg: number;
  authData: Uint8Array;
  credentialId: string;
} {
  const { value } = decodeCbor(attestationObjectBytes, 0);
  if (!(value instanceof Map)) throw new Error("INVALID_ATTESTATION_MAP");
  const authData = value.get("authData");
  if (!(authData instanceof Uint8Array)) throw new Error("MISSING_AUTH_DATA");

  const parsed = parseAuthenticatorData(authData);
  if (!parsed.attestedDataIncluded || authData.length < 55) {
    throw new Error("MISSING_ATTESTED_CREDENTIAL");
  }

  const view = new DataView(authData.buffer, authData.byteOffset, authData.byteLength);
  const credLen = view.getUint16(53, false);
  const credStart = 55;
  const credEnd = credStart + credLen;
  if (authData.length <= credEnd) throw new Error("TRUNCATED_CREDENTIAL_DATA");

  const credBytes = authData.slice(credStart, credEnd);
  const { value: coseMap } = decodeCbor(authData, credEnd);
  if (!(coseMap instanceof Map)) throw new Error("INVALID_COSE_KEY");

  const kty = coseMap.get(1);
  const alg = Number(coseMap.get(3));

  let spki: Uint8Array;
  if (kty === 2 && alg === -7) {
    const x = coseMap.get(-2);
    const y = coseMap.get(-3);
    if (!(x instanceof Uint8Array) || !(y instanceof Uint8Array) || x.length !== 32 || y.length !== 32) {
      throw new Error("INVALID_EC_COORDINATES");
    }
    spki = new Uint8Array(EC_P256_SPKI_PREFIX.length + 65);
    spki.set(EC_P256_SPKI_PREFIX, 0);
    spki[EC_P256_SPKI_PREFIX.length] = 0x04;
    spki.set(x, EC_P256_SPKI_PREFIX.length + 1);
    spki.set(y, EC_P256_SPKI_PREFIX.length + 33);
  } else if (kty === 3 && alg === -257) {
    const n = coseMap.get(-1);
    const e = coseMap.get(-2);
    if (!(n instanceof Uint8Array) || !(e instanceof Uint8Array)) {
      throw new Error("INVALID_RSA_KEY");
    }
    const rsaPub = derWrap(0x30, derInt(n), derInt(e));
    const bitString = derWrap(0x03, new Uint8Array([0x00]), rsaPub);
    spki = derWrap(0x30, RSA_ALGO_ID, bitString);
  } else {
    throw new Error(`UNSUPPORTED_KEY_ALG_${alg}`);
  }

  return {
    spkiBase64Url: bytesToBase64Url(spki),
    alg,
    authData,
    credentialId: bytesToBase64Url(credBytes),
  };
}

export async function sha256(bytes: Uint8Array): Promise<Uint8Array> {
  const digest = await crypto.subtle.digest("SHA-256", bytes as BufferSource);
  return new Uint8Array(digest);
}

export interface VerifyAssertionParams {
  publicKeySpki: string;
  alg: number;
  authenticatorData: Uint8Array;
  clientDataJSON: Uint8Array;
  signature: Uint8Array;
  expectedChallenge: string;
  expectedRpId: string;
  prevSignCount: number;
}

export async function verifyAssertionSignature(params: VerifyAssertionParams): Promise<{ newSignCount: number }> {
  const clientJsonText = new TextDecoder().decode(params.clientDataJSON);
  let clientData: { type?: string; challenge?: string; origin?: string };
  try {
    clientData = JSON.parse(clientJsonText);
  } catch {
    throw new Error("INVALID_CLIENT_DATA_JSON");
  }

  if (clientData.type !== "webauthn.get") {
    throw new Error("INVALID_CLIENT_DATA_TYPE");
  }
  if (clientData.challenge !== params.expectedChallenge) {
    throw new Error("CHALLENGE_MISMATCH");
  }
  if (!clientData.origin) {
    throw new Error("MISSING_ORIGIN");
  }

  let originUrl: URL;
  try {
    originUrl = new URL(clientData.origin);
  } catch {
    throw new Error("INVALID_ORIGIN_URL");
  }

  const hostOk =
    originUrl.hostname === params.expectedRpId ||
    originUrl.hostname.endsWith(`.${params.expectedRpId}`);
  const schemeOk =
    originUrl.protocol === "https:" ||
    originUrl.hostname === "localhost" ||
    originUrl.hostname === "127.0.0.1";
  if (!hostOk || !schemeOk) {
    throw new Error("ORIGIN_RP_MISMATCH");
  }

  const parsedAuth = parseAuthenticatorData(params.authenticatorData);
  const expectedRpHash = await sha256(new TextEncoder().encode(params.expectedRpId));
  if (!equalBytes(parsedAuth.rpIdHash, expectedRpHash)) {
    throw new Error("RP_ID_HASH_MISMATCH");
  }
  if (!parsedAuth.userPresent || !parsedAuth.userVerified) {
    throw new Error("USER_NOT_VERIFIED");
  }

  // Passkey на Apple/Google часто всегда передаёт signCount=0, поэтому блокируем только явный откат ненулевого счётчика
  if (parsedAuth.signCount > 0 && params.prevSignCount > 0 && parsedAuth.signCount <= params.prevSignCount) {
    throw new Error("SIGN_COUNT_ROLLBACK");
  }

  const clientDataHash = await sha256(params.clientDataJSON);
  const signedData = new Uint8Array(params.authenticatorData.length + clientDataHash.length);
  signedData.set(params.authenticatorData, 0);
  signedData.set(clientDataHash, params.authenticatorData.length);

  const spkiBytes = base64UrlToBytes(params.publicKeySpki);
  let verified = false;
  if (params.alg === -7) {
    const key = await crypto.subtle.importKey(
      "spki",
      spkiBytes as BufferSource,
      { name: "ECDSA", namedCurve: "P-256" },
      false,
      ["verify"],
    );
    const sigRaw = derToP1363(params.signature);
    verified = await crypto.subtle.verify(
      { name: "ECDSA", hash: "SHA-256" },
      key,
      sigRaw as BufferSource,
      signedData as BufferSource,
    );
  } else if (params.alg === -257) {
    const key = await crypto.subtle.importKey(
      "spki",
      spkiBytes as BufferSource,
      { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" },
      false,
      ["verify"],
    );
    verified = await crypto.subtle.verify(
      "RSASSA-PKCS1-v1_5",
      key,
      params.signature as BufferSource,
      signedData as BufferSource,
    );
  } else {
    throw new Error(`UNSUPPORTED_ALG_${params.alg}`);
  }

  if (!verified) {
    throw new Error("INVALID_BIOMETRIC_SIGNATURE");
  }

  return { newSignCount: parsedAuth.signCount };
}
