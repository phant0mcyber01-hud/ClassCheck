// Чистые криптографические утилиты WebAuthn (Web Crypto API) без сторонних зависимостей.
// Совместимы с Deno Edge Runtime и Node.js 24 для модульного тестирования.

const MAX_BASE64URL_LEN = 16_384;
const MAX_CBOR_DEPTH = 6;
const MAX_CBOR_COLLECTION_LEN = 64;

export function bytesToBase64Url(bytes: Uint8Array): string {
  let bin = "";
  for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
  return btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

export function base64UrlToBytes(input: string): Uint8Array {
  if (typeof input !== "string" || input.length === 0 || input.length > MAX_BASE64URL_LEN) {
    throw new Error("INVALID_BASE64URL_LENGTH");
  }
  if (!/^[A-Za-z0-9_-]+={0,2}$/.test(input)) {
    throw new Error("INVALID_BASE64URL_CHARS");
  }
  const stripped = input.replace(/=+$/, "");
  if (stripped.length % 4 === 1) {
    throw new Error("INVALID_BASE64URL_PADDING");
  }
  const normalized = stripped.replace(/-/g, "+").replace(/_/g, "/");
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
 * Строго конвертирует ASN.1 DER подпись ECDSA P-256 (WebAuthn) в raw IEEE P1363 (64 байта r||s).
 * Отклоняет обрезанные буферы, лишние хвостовые байты и некорректные INTEGER.
 */
export function derToP1363(der: Uint8Array): Uint8Array {
  if (der.length === 64) {
    // Raw P1363: убеждаемся, что r и s не нулевые
    const rZero = der.subarray(0, 32).every((b) => b === 0);
    const sZero = der.subarray(32, 64).every((b) => b === 0);
    if (rZero || sZero) throw new Error("INVALID_RAW_SIGNATURE_ZERO");
    return der;
  }

  if (der.length < 8 || der.length > 72) {
    throw new Error("INVALID_DER_LENGTH");
  }

  let offset = 0;
  if (der[offset++] !== 0x30) throw new Error("INVALID_DER_SEQUENCE");

  let seqLen = der[offset++];
  if (seqLen & 0x80) {
    const numBytes = seqLen & 0x7f;
    if (numBytes !== 1 || offset >= der.length) {
      throw new Error("INVALID_DER_SEQUENCE_LENGTH");
    }
    seqLen = der[offset++];
    if (seqLen < 128) {
      throw new Error("NON_CANONICAL_DER_LENGTH");
    }
  }

  if (offset + seqLen !== der.length) {
    throw new Error("DER_TRAILING_OR_TRUNCATED_BYTES");
  }

  const readInt32 = (): Uint8Array => {
    if (offset + 2 > der.length || der[offset++] !== 0x02) {
      throw new Error("INVALID_DER_INTEGER");
    }
    const len = der[offset++];
    if (len < 1 || len > 33 || offset + len > der.length) {
      throw new Error("INVALID_DER_INTEGER_LENGTH");
    }
    const slice = der.subarray(offset, offset + len);
    offset += len;

    // Запрет отрицательных чисел и лишних ведущих нулей в DER INTEGER
    if ((slice[0] & 0x80) !== 0) {
      throw new Error("NEGATIVE_DER_INTEGER");
    }
    if (slice.length > 1 && slice[0] === 0x00 && (slice[1] & 0x80) === 0) {
      throw new Error("NON_CANONICAL_DER_INTEGER");
    }

    let body = slice;
    if (body.length === 33) {
      if (body[0] !== 0x00) throw new Error("OVERSIZED_DER_INTEGER");
      body = body.subarray(1);
    }

    const out = new Uint8Array(32);
    out.set(body, 32 - body.length);
    if (out.every((b) => b === 0)) {
      throw new Error("ZERO_DER_INTEGER");
    }
    return out;
  };

  const r = readInt32();
  const s = readInt32();
  if (offset !== der.length) {
    throw new Error("DER_EXTRA_ELEMENTS");
  }

  const res = new Uint8Array(64);
  res.set(r, 0);
  res.set(s, 32);
  return res;
}

// Безопасный CBOR-декодер с контролем границ и глубины вложенности для разбора attestationObject
export function decodeCbor(
  buf: Uint8Array,
  start = 0,
  depth = 0,
): { value: unknown; next: number } {
  if (depth > MAX_CBOR_DEPTH) {
    throw new Error("CBOR_MAX_DEPTH_EXCEEDED");
  }
  if (start < 0 || start >= buf.length) {
    throw new Error("CBOR_UNEXPECTED_EOF");
  }

  let offset = start;
  const initial = buf[offset++];
  const major = initial >> 5;
  const info = initial & 0x1f;

  const readUint = (bits: number): number => {
    if (bits < 24) return bits;
    if (bits === 24) {
      if (offset + 1 > buf.length) throw new Error("CBOR_UNEXPECTED_EOF");
      return buf[offset++];
    }
    if (bits === 25) {
      if (offset + 2 > buf.length) throw new Error("CBOR_UNEXPECTED_EOF");
      const v = (buf[offset] << 8) | buf[offset + 1];
      offset += 2;
      return v;
    }
    if (bits === 26) {
      if (offset + 4 > buf.length) throw new Error("CBOR_UNEXPECTED_EOF");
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
    if (offset + len > buf.length) throw new Error("CBOR_UNEXPECTED_EOF");
    const val = buf.slice(offset, offset + len);
    return { value: val, next: offset + len };
  }
  if (major === 3) {
    const len = readUint(info);
    if (offset + len > buf.length) throw new Error("CBOR_UNEXPECTED_EOF");
    const val = new TextDecoder().decode(buf.slice(offset, offset + len));
    return { value: val, next: offset + len };
  }
  if (major === 4) {
    const len = readUint(info);
    if (len > MAX_CBOR_COLLECTION_LEN) throw new Error("CBOR_COLLECTION_TOO_LARGE");
    const arr: unknown[] = [];
    for (let i = 0; i < len; i++) {
      const item = decodeCbor(buf, offset, depth + 1);
      arr.push(item.value);
      offset = item.next;
    }
    return { value: arr, next: offset };
  }
  if (major === 5) {
    const len = readUint(info);
    if (len > MAX_CBOR_COLLECTION_LEN) throw new Error("CBOR_COLLECTION_TOO_LARGE");
    const map = new Map<unknown, unknown>();
    for (let i = 0; i < len; i++) {
      const k = decodeCbor(buf, offset, depth + 1);
      const v = decodeCbor(buf, k.next, depth + 1);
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
  if (attestationObjectBytes.length > 12_288) {
    throw new Error("ATTESTATION_TOO_LARGE");
  }
  const { value } = decodeCbor(attestationObjectBytes, 0, 0);
  if (!(value instanceof Map)) throw new Error("INVALID_ATTESTATION_MAP");
  const authData = value.get("authData");
  if (!(authData instanceof Uint8Array)) throw new Error("MISSING_AUTH_DATA");

  const parsed = parseAuthenticatorData(authData);
  if (!parsed.attestedDataIncluded || authData.length < 55) {
    throw new Error("MISSING_ATTESTED_CREDENTIAL");
  }

  const view = new DataView(authData.buffer, authData.byteOffset, authData.byteLength);
  const credLen = view.getUint16(53, false);
  if (credLen < 16 || credLen > 1024) {
    throw new Error("INVALID_CREDENTIAL_ID_LENGTH");
  }
  const credStart = 55;
  const credEnd = credStart + credLen;
  if (authData.length <= credEnd) throw new Error("TRUNCATED_CREDENTIAL_DATA");

  const credBytes = authData.slice(credStart, credEnd);
  const { value: coseMap } = decodeCbor(authData, credEnd, 0);
  if (!(coseMap instanceof Map)) throw new Error("INVALID_COSE_KEY");

  const kty = coseMap.get(1);
  const alg = Number(coseMap.get(3));

  let spki: Uint8Array;
  if (kty === 2 && alg === -7) {
    const crv = coseMap.get(-1);
    const x = coseMap.get(-2);
    const y = coseMap.get(-3);
    if (crv !== 1 || !(x instanceof Uint8Array) || !(y instanceof Uint8Array) || x.length !== 32 || y.length !== 32) {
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
    if (!(n instanceof Uint8Array) || !(e instanceof Uint8Array) || n.length < 256 || n.length > 512 || e.length < 1 || e.length > 8) {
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

export async function validateImportableSpki(spkiBase64Url: string, alg: number): Promise<void> {
  const spkiBytes = base64UrlToBytes(spkiBase64Url);
  if (alg === -7) {
    await crypto.subtle.importKey(
      "spki",
      spkiBytes as BufferSource,
      { name: "ECDSA", namedCurve: "P-256" },
      false,
      ["verify"],
    );
  } else if (alg === -257) {
    await crypto.subtle.importKey(
      "spki",
      spkiBytes as BufferSource,
      { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" },
      false,
      ["verify"],
    );
  } else {
    throw new Error(`UNSUPPORTED_ALG_${alg}`);
  }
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
  let clientData: { type?: string; challenge?: string; origin?: string; crossOrigin?: boolean };
  try {
    clientData = JSON.parse(clientJsonText);
  } catch {
    throw new Error("INVALID_CLIENT_DATA_JSON");
  }

  if (clientData.type !== "webauthn.get") {
    throw new Error("INVALID_CLIENT_DATA_TYPE");
  }
  if (clientData.crossOrigin === true) {
    throw new Error("CROSS_ORIGIN_ASSERTION_FORBIDDEN");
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

  // Passkey на Apple/Google может всегда передавать signCount=0, поэтому блокируем любой откат ненулевого счётчика
  if ((parsedAuth.signCount > 0 || params.prevSignCount > 0) && parsedAuth.signCount <= params.prevSignCount) {
    if (parsedAuth.signCount !== 0 || params.prevSignCount > 0) {
      throw new Error("SIGN_COUNT_ROLLBACK");
    }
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
