// Edge Function: серверная привязка устройств WebAuthn (Face ID / Отпечаток)
// и криптографическая проверка подписи при отметке посещаемости.
import { createClient } from "npm:@supabase/supabase-js@2";
import {
  base64UrlToBytes,
  bytesToBase64Url,
  equalBytes,
  extractSpkiFromAttestation,
  parseAuthenticatorData,
  sha256,
  validateImportableSpki,
  verifyAssertionSignature,
} from "./crypto.ts";

const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
const SUPABASE_ANON_KEY = Deno.env.get("SUPABASE_ANON_KEY")!;
const SUPABASE_SERVICE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;

const DEFAULT_ALLOWED_ORIGINS = [
  "https://phant0mcyber01-hud.github.io",
  "http://localhost:5173",
  "http://localhost:4173",
  "http://127.0.0.1:5173",
  "http://127.0.0.1:4173",
];

const EXTRA_ORIGINS = (Deno.env.get("ALLOWED_ORIGIN") ?? "")
  .split(",")
  .map((s) => s.trim())
  .filter((s) => s.length > 0 && s !== "*");

const ALLOWED_ORIGINS = new Set<string>([...DEFAULT_ALLOWED_ORIGINS, ...EXTRA_ORIGINS]);

const ALLOWED_RP_IDS = new Set<string>(
  Array.from(ALLOWED_ORIGINS)
    .map((o) => {
      try {
        return new URL(o).hostname.toLowerCase();
      } catch {
        return "";
      }
    })
    .filter(Boolean),
);

const admin = createClient(SUPABASE_URL, SUPABASE_SERVICE_KEY, {
  auth: { persistSession: false },
});

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const CHALLENGE_TTL_MS = 120_000;
const MAX_BODY_BYTES = 32_768;

function buildCorsHeaders(req: Request): Record<string, string> {
  const reqOrigin = req.headers.get("Origin") ?? "";
  const allowOrigin = ALLOWED_ORIGINS.has(reqOrigin)
    ? reqOrigin
    : "https://phant0mcyber01-hud.github.io";
  return {
    "Access-Control-Allow-Origin": allowOrigin,
    "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Vary": "Origin",
  };
}

function json(req: Request, body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      ...buildCorsHeaders(req),
      "Content-Type": "application/json",
      "Cache-Control": "no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}

/**
 * Строгая проверка Origin и RP ID по белому списку доверенных доменов.
 * Исключает привязку ключа к стороннему домену при отсутствии заголовка Origin.
 */
function resolveTrustedRpId(req: Request, rawRpId: unknown): string {
  const originHeader = req.headers.get("Origin") ?? "";
  if (!originHeader || !ALLOWED_ORIGINS.has(originHeader)) {
    throw new Error("UNTRUSTED_ORIGIN");
  }

  let originHost: string;
  try {
    originHost = new URL(originHeader).hostname.toLowerCase();
  } catch {
    throw new Error("INVALID_ORIGIN");
  }

  const requested = String(rawRpId ?? "").trim().toLowerCase() || originHost;
  if (!ALLOWED_RP_IDS.has(requested)) {
    throw new Error("UNTRUSTED_RP_ID");
  }
  if (requested !== originHost && !originHost.endsWith(`.${requested}`)) {
    throw new Error("ORIGIN_RP_MISMATCH");
  }
  return requested;
}

async function consumeChallenge(userId: string, challenge: string, purpose: "register" | "authenticate") {
  if (!challenge || challenge.length > 256) return null;
  const nowIso = new Date().toISOString();
  const { data, error } = await admin
    .from("webauthn_challenges")
    .update({ used_at: nowIso })
    .eq("user_id", userId)
    .eq("challenge", challenge)
    .eq("purpose", purpose)
    .is("used_at", null)
    .gt("expires_at", nowIso)
    .select("id, challenge, rp_id")
    .maybeSingle();

  if (error || !data) {
    return null;
  }
  return data as {
    id: string;
    challenge: string;
    rp_id: string;
  };
}

function translateDbError(msg: string): { code: string; message: string } {
  if (msg.includes("OUT_OF_ZONE")) {
    const d = /OUT_OF_ZONE:(\d+)/.exec(msg)?.[1];
    return {
      code: "OUT_OF_ZONE",
      message: `Вы вне территории школы${d ? ` (дистанция ${d} м)` : ""}`,
    };
  }
  if (msg.includes("ALREADY_CHECKED_IN")) return { code: "ALREADY_CHECKED_IN", message: "Приход уже отмечен" };
  if (msg.includes("NOT_CHECKED_IN")) return { code: "NOT_CHECKED_IN", message: "Сначала отметьте приход" };
  if (msg.includes("USER_INACTIVE")) return { code: "USER_INACTIVE", message: "Учётная запись деактивирована" };
  if (msg.includes("SCHOOL_NOT_SET")) return { code: "SCHOOL_NOT_SET", message: "Школа не назначена" };
  if (msg.includes("INVALID_COORDS")) return { code: "INVALID_COORDS", message: "Некорректные координаты GPS" };
  if (msg.includes("BIOMETRIC_REQUIRED")) return { code: "BIOMETRIC_REQUIRED", message: "Требуется биометрическая подпись" };
  return { code: "CHECKIN_FAILED", message: "Не удалось сохранить отметку на сервере" };
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: buildCorsHeaders(req) });
  }
  if (req.method !== "POST") return json(req, { error: "METHOD_NOT_ALLOWED" }, 405);

  const reqOrigin = req.headers.get("Origin");
  if (reqOrigin && !ALLOWED_ORIGINS.has(reqOrigin)) {
    return json(req, { error: "FORBIDDEN_ORIGIN", message: "Неразрешённый домен запроса" }, 403);
  }

  const contentLength = Number(req.headers.get("Content-Length") ?? "0");
  if (contentLength > MAX_BODY_BYTES) {
    return json(req, { error: "PAYLOAD_TOO_LARGE" }, 413);
  }

  const authHeader = req.headers.get("Authorization") ?? "";
  if (!authHeader.startsWith("Bearer ")) return json(req, { error: "UNAUTHORIZED" }, 401);

  const userClient = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
    global: { headers: { Authorization: authHeader } },
    auth: { persistSession: false },
  });

  const { data: authData, error: authError } = await userClient.auth.getUser();
  if (authError || !authData.user) return json(req, { error: "UNAUTHORIZED" }, 401);

  const { data: caller } = await admin
    .from("users")
    .select("id, school_id, full_name, email, role, is_active")
    .eq("id", authData.user.id)
    .single();
  if (!caller || !caller.is_active) {
    return json(req, { error: "USER_INACTIVE", message: "Учётная запись деактивирована" }, 403);
  }
  if (!caller.school_id) {
    return json(req, { error: "SCHOOL_NOT_SET", message: "Учётная запись не привязана к школе" }, 400);
  }

  let body: Record<string, unknown>;
  try {
    const rawText = await req.text();
    if (rawText.length > MAX_BODY_BYTES) {
      return json(req, { error: "PAYLOAD_TOO_LARGE" }, 413);
    }
    const parsed = JSON.parse(rawText);
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      return json(req, { error: "BAD_REQUEST" }, 400);
    }
    body = parsed as Record<string, unknown>;
  } catch {
    return json(req, { error: "BAD_REQUEST" }, 400);
  }

  switch (body.action) {
    case "status": {
      const { data: devices, error } = await admin
        .from("user_biometrics")
        .select("id, user_id, credential_id, device_label, rp_id, created_at, last_used_at")
        .eq("user_id", caller.id)
        .order("created_at", { ascending: false });
      if (error) return json(req, { error: "DB_ERROR", message: "Ошибка загрузки статуса устройства" }, 400);
      return json(req, { devices: devices ?? [] });
    }

    case "register_options": {
      let rpId: string;
      try {
        rpId = resolveTrustedRpId(req, body.rp_id);
      } catch {
        return json(req, { error: "INVALID_RP_ID", message: "Откройте приложение с официального адреса школы по HTTPS" }, 403);
      }

      const { data: existing } = await admin
        .from("user_biometrics")
        .select("id, device_label")
        .eq("user_id", caller.id)
        .limit(1);
      if (existing && existing.length > 0) {
        return json(
          req,
          {
            error: "DEVICE_ALREADY_BOUND",
            message:
              "У вас уже привязано устройство в базе данных. Для привязки нового телефона обратитесь к завучу для сброса старого ключа.",
          },
          409,
        );
      }

      await admin
        .from("webauthn_challenges")
        .delete()
        .eq("user_id", caller.id)
        .or(`expires_at.lt.${new Date().toISOString()},purpose.eq.register`);

      const challengeBytes = crypto.getRandomValues(new Uint8Array(32));
      const challenge = bytesToBase64Url(challengeBytes);
      const expiresAt = new Date(Date.now() + CHALLENGE_TTL_MS).toISOString();

      const { error } = await admin.from("webauthn_challenges").insert({
        user_id: caller.id,
        purpose: "register",
        challenge,
        rp_id: rpId,
        expires_at: expiresAt,
      });
      if (error) return json(req, { error: "CHALLENGE_ERROR", message: "Не удалось создать код подтверждения" }, 400);

      return json(req, {
        challenge,
        rp: { id: rpId, name: "Школьный Табель" },
        user: {
          id: caller.id,
          name: caller.email ?? caller.id,
          displayName: caller.full_name,
        },
      });
    }

    case "register_verify": {
      const credentialId = String(body.credential_id ?? "").trim();
      const clientDataB64 = String(body.client_data_json ?? "").trim();
      const attestationB64 = String(body.attestation_object ?? "").trim();
      const deviceLabel = String(body.device_label ?? "Устройство")
        .replace(/[^\p{L}\p{N}\s()._-]/gu, "")
        .trim()
        .slice(0, 60) || "Устройство";

      if (
        !credentialId ||
        credentialId.length > 1024 ||
        !clientDataB64 ||
        clientDataB64.length > 4096 ||
        !attestationB64 ||
        attestationB64.length > 16384
      ) {
        return json(req, { error: "VALIDATION", message: "Неполные или некорректные данные регистрации WebAuthn" }, 400);
      }

      let clientDataBytes: Uint8Array;
      let attestationBytes: Uint8Array;
      try {
        clientDataBytes = base64UrlToBytes(clientDataB64);
        attestationBytes = base64UrlToBytes(attestationB64);
      } catch {
        return json(req, { error: "INVALID_ENCODING", message: "Повреждённые данные WebAuthn" }, 400);
      }

      let clientData: { type?: string; challenge?: string; origin?: string; crossOrigin?: boolean };
      try {
        clientData = JSON.parse(new TextDecoder().decode(clientDataBytes));
      } catch {
        return json(req, { error: "INVALID_CLIENT_DATA" }, 400);
      }

      if (
        clientData.type !== "webauthn.create" ||
        clientData.crossOrigin === true ||
        !clientData.challenge ||
        !clientData.origin ||
        !ALLOWED_ORIGINS.has(clientData.origin)
      ) {
        return json(req, { error: "INVALID_CLIENT_DATA", message: "Неверный формат или домен ответа WebAuthn" }, 400);
      }

      const consumed = await consumeChallenge(caller.id, clientData.challenge, "register");
      if (!consumed || !ALLOWED_RP_IDS.has(consumed.rp_id)) {
        return json(
          req,
          { error: "CHALLENGE_EXPIRED", message: "Время подтверждения истекло. Попробуйте привязать заново" },
          400,
        );
      }

      let originUrl: URL;
      try {
        originUrl = new URL(clientData.origin);
      } catch {
        return json(req, { error: "INVALID_ORIGIN" }, 400);
      }
      const hostOk =
        originUrl.hostname === consumed.rp_id || originUrl.hostname.endsWith(`.${consumed.rp_id}`);
      const schemeOk =
        originUrl.protocol === "https:" ||
        originUrl.hostname === "localhost" ||
        originUrl.hostname === "127.0.0.1";
      if (!hostOk || !schemeOk) {
        return json(req, { error: "ORIGIN_MISMATCH", message: "Домен ответа WebAuthn не совпадает с сайтом" }, 400);
      }

      // Публичный ключ и credentialId извлекаются СТРОГО из подписанного/аутентифицированного authData внутри attestationObject
      let spki: string;
      let alg: number;
      let signCount = 0;
      try {
        const extracted = extractSpkiFromAttestation(attestationBytes);
        if (extracted.credentialId !== credentialId) {
          return json(req, { error: "CREDENTIAL_ID_MISMATCH", message: "Несовпадение идентификатора ключа устройства" }, 400);
        }
        const parsedAuth = parseAuthenticatorData(extracted.authData);
        const expectedHash = await sha256(new TextEncoder().encode(consumed.rp_id));
        if (!equalBytes(parsedAuth.rpIdHash, expectedHash)) {
          return json(req, { error: "RP_ID_MISMATCH", message: "Неверный идентификатор домена" }, 400);
        }
        if (!parsedAuth.userPresent || !parsedAuth.userVerified) {
          return json(req, { error: "USER_NOT_VERIFIED", message: "Биометрическая проверка не подтверждена" }, 400);
        }
        await validateImportableSpki(extracted.spkiBase64Url, extracted.alg);
        spki = extracted.spkiBase64Url;
        alg = extracted.alg;
        signCount = parsedAuth.signCount;
      } catch {
        return json(
          req,
          {
            error: "KEY_EXTRACT_FAILED",
            message: "Не удалось проверить аттестацию публичного ключа устройства",
          },
          400,
        );
      }

      const { data: inserted, error: insErr } = await admin
        .from("user_biometrics")
        .insert({
          user_id: caller.id,
          school_id: caller.school_id,
          credential_id: credentialId,
          public_key_spki: spki,
          public_key_alg: alg,
          sign_count: signCount,
          device_label: deviceLabel,
          rp_id: consumed.rp_id,
          last_used_at: new Date().toISOString(),
        })
        .select("id, user_id, credential_id, device_label, rp_id, created_at, last_used_at")
        .single();

      if (insErr) {
        const isDupUser = insErr.message.includes("idx_user_biometrics_unique_user");
        const isDupCred = insErr.message.includes("credential_id");
        return json(
          req,
          {
            error: isDupUser ? "DEVICE_ALREADY_BOUND" : "BIND_FAILED",
            message: isDupUser
              ? "Устройство уже привязано к вашему аккаунту"
              : isDupCred
                ? "Этот ключ устройства уже используется другим сотрудником"
                : "Не удалось сохранить ключ устройства",
          },
          isDupUser ? 409 : 400,
        );
      }

      return json(req, { ok: true, device: inserted });
    }

    case "auth_options": {
      let rpId: string;
      try {
        rpId = resolveTrustedRpId(req, body.rp_id);
      } catch {
        return json(req, { error: "INVALID_RP_ID", message: "Откройте приложение с официального адреса школы по HTTPS" }, 403);
      }

      const { data: devices, error } = await admin
        .from("user_biometrics")
        .select("id, credential_id, rp_id, device_label")
        .eq("user_id", caller.id);
      if (error) return json(req, { error: "DB_ERROR", message: "Ошибка проверки привязки устройства" }, 400);
      if (!devices || devices.length === 0) {
        return json(
          req,
          {
            error: "NO_BOUND_DEVICE",
            message: "У вас нет привязанного устройства в базе. Нажмите «Привязать Face ID / Отпечаток к базе».",
          },
          404,
        );
      }

      const matching = devices.filter((d) => d.rp_id === rpId);
      if (matching.length === 0) {
        return json(
          req,
          {
            error: "WRONG_DOMAIN",
            bound_rp_id: devices[0].rp_id,
            message: `Устройство было привязано на другом адресе (${devices[0].rp_id}). Обратитесь к завучу для сброса привязки.`,
          },
          409,
        );
      }

      await admin
        .from("webauthn_challenges")
        .delete()
        .eq("user_id", caller.id)
        .lt("expires_at", new Date().toISOString());

      const challenge = bytesToBase64Url(crypto.getRandomValues(new Uint8Array(32)));
      const expiresAt = new Date(Date.now() + CHALLENGE_TTL_MS).toISOString();

      const { error: chalErr } = await admin.from("webauthn_challenges").insert({
        user_id: caller.id,
        purpose: "authenticate",
        challenge,
        rp_id: rpId,
        expires_at: expiresAt,
      });
      if (chalErr) return json(req, { error: "CHALLENGE_ERROR", message: "Не удалось создать код подтверждения" }, 400);

      return json(req, {
        challenge,
        rp_id: rpId,
        allowCredentials: matching.map((d) => ({ id: d.credential_id, type: "public-key" })),
      });
    }

    case "verify_only":
    case "verify_and_checkin": {
      const credentialId = String(body.credential_id ?? "").trim();
      const authDataB64 = String(body.authenticator_data ?? "").trim();
      const clientDataB64 = String(body.client_data_json ?? "").trim();
      const signatureB64 = String(body.signature ?? "").trim();

      if (
        !credentialId ||
        credentialId.length > 1024 ||
        !authDataB64 ||
        authDataB64.length > 4096 ||
        !clientDataB64 ||
        clientDataB64.length > 4096 ||
        !signatureB64 ||
        signatureB64.length > 2048
      ) {
        return json(req, { error: "VALIDATION", message: "Неполные данные криптоподписи WebAuthn" }, 400);
      }

      let clientDataBytes: Uint8Array;
      let authDataBytes: Uint8Array;
      let signatureBytes: Uint8Array;
      try {
        clientDataBytes = base64UrlToBytes(clientDataB64);
        authDataBytes = base64UrlToBytes(authDataB64);
        signatureBytes = base64UrlToBytes(signatureB64);
      } catch {
        return json(req, { error: "INVALID_ENCODING", message: "Повреждённые данные криптоподписи" }, 400);
      }

      let clientData: { challenge?: string; origin?: string };
      try {
        clientData = JSON.parse(new TextDecoder().decode(clientDataBytes));
      } catch {
        return json(req, { error: "INVALID_CLIENT_DATA" }, 400);
      }
      if (!clientData.challenge || !clientData.origin || !ALLOWED_ORIGINS.has(clientData.origin)) {
        return json(req, { error: "INVALID_CLIENT_DATA", message: "Отсутствует challenge или неразрешённый домен" }, 400);
      }

      const consumed = await consumeChallenge(caller.id, clientData.challenge, "authenticate");
      if (!consumed) {
        return json(
          req,
          { error: "CHALLENGE_EXPIRED", message: "Код подтверждения устарел. Повторите попытку" },
          400,
        );
      }

      const { data: bound, error: boundErr } = await admin
        .from("user_biometrics")
        .select("*")
        .eq("user_id", caller.id)
        .eq("credential_id", credentialId)
        .maybeSingle();

      if (boundErr || !bound || bound.rp_id !== consumed.rp_id) {
        return json(
          req,
          {
            error: "UNKNOWN_CREDENTIAL",
            message: "Этот телефон не совпадает с привязанным в базе устройством этого учителя.",
          },
          403,
        );
      }

      let newSignCount = bound.sign_count;
      try {
        const res = await verifyAssertionSignature({
          publicKeySpki: bound.public_key_spki,
          alg: bound.public_key_alg,
          authenticatorData: authDataBytes,
          clientDataJSON: clientDataBytes,
          signature: signatureBytes,
          expectedChallenge: consumed.challenge,
          expectedRpId: bound.rp_id,
          prevSignCount: Number(bound.sign_count ?? 0),
        });
        newSignCount = res.newSignCount;
      } catch {
        return json(
          req,
          {
            error: "BIOMETRIC_VERIFY_FAILED",
            message: "Серверная проверка криптоподписи устройства не пройдена",
          },
          403,
        );
      }

      await admin
        .from("user_biometrics")
        .update({
          last_used_at: new Date().toISOString(),
          sign_count: Math.max(Number(bound.sign_count ?? 0), newSignCount),
        })
        .eq("id", bound.id);

      if (body.action === "verify_only") {
        return json(req, { ok: true, device_label: bound.device_label });
      }

      const eventType = body.event_type === "check_out" ? "check_out" : body.event_type === "check_in" ? "check_in" : null;
      const lat = Number(body.lat);
      const lng = Number(body.lng);
      const isMocked = Boolean(body.is_mocked);
      if (!eventType || !Number.isFinite(lat) || !Number.isFinite(lng)) {
        return json(req, { error: "VALIDATION", message: "Некорректные данные события или GPS" }, 400);
      }
      if (isMocked) {
        return json(req, { error: "MOCK_LOCATION", message: "Обнаружена подмена GPS. Отметка заблокирована" }, 403);
      }

      const { data: log, error: rpcErr } = await admin.rpc("register_verified_attendance", {
        p_user_id: caller.id,
        p_event_type: eventType,
        p_lat: lat,
        p_lng: lng,
        p_credential_id: credentialId,
      });
      if (rpcErr) {
        const mapped = translateDbError(rpcErr.message);
        return json(req, { error: mapped.code, message: mapped.message }, 400);
      }

      return json(req, { ok: true, log, device_label: bound.device_label });
    }

    case "reset_device": {
      const targetUserId = String(body.user_id ?? caller.id);
      if (!UUID_RE.test(targetUserId)) {
        return json(req, { error: "VALIDATION", message: "Некорректный ID сотрудника" }, 400);
      }

      if (caller.role !== "admin" && caller.role !== "developer") {
        return json(
          req,
          {
            error: "FORBIDDEN",
            message: "Отвязать телефон может только завуч или администратор школы",
          },
          403,
        );
      }

      const { data: target } = await admin
        .from("users")
        .select("id, school_id, role")
        .eq("id", targetUserId)
        .single();
      if (!target || target.school_id !== caller.school_id) {
        return json(req, { error: "FORBIDDEN" }, 403);
      }
      if (target.role === "developer" && caller.role !== "developer" && target.id !== caller.id) {
        return json(
          req,
          { error: "FORBIDDEN", message: "Только разработчик может сбросить ключ разработчика" },
          403,
        );
      }

      await admin.from("user_biometrics").delete().eq("user_id", targetUserId);
      await admin.from("webauthn_challenges").delete().eq("user_id", targetUserId);

      return json(req, { ok: true });
    }

    default:
      return json(req, { error: "UNKNOWN_ACTION" }, 400);
  }
});
