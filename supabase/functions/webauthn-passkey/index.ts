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
  verifyAssertionSignature,
} from "./crypto.ts";

const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
const SUPABASE_ANON_KEY = Deno.env.get("SUPABASE_ANON_KEY")!;
const SUPABASE_SERVICE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const ALLOWED_ORIGIN = Deno.env.get("ALLOWED_ORIGIN") || "*";

const admin = createClient(SUPABASE_URL, SUPABASE_SERVICE_KEY, {
  auth: { persistSession: false },
});

const corsHeaders = {
  "Access-Control-Allow-Origin": ALLOWED_ORIGIN,
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  ...(ALLOWED_ORIGIN !== "*" ? { Vary: "Origin" } : {}),
};

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const CHALLENGE_TTL_MS = 120_000;

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      ...corsHeaders,
      "Content-Type": "application/json",
      "Cache-Control": "no-store",
    },
  });
}

function resolveRpId(req: Request, rawRpId: unknown): string {
  const origin = req.headers.get("Origin");
  let originHost = "";
  if (origin) {
    try {
      originHost = new URL(origin).hostname;
    } catch {
      originHost = "";
    }
  }
  const requested = String(rawRpId ?? "").trim().toLowerCase();
  if (originHost) {
    if (!requested) return originHost;
    if (requested === originHost || originHost.endsWith(`.${requested}`)) {
      return requested;
    }
    throw new Error("INVALID_RP_ID");
  }
  if (!requested) throw new Error("MISSING_RP_ID");
  return requested;
}

async function consumeChallenge(userId: string, challenge: string, purpose: "register" | "authenticate") {
  const nowIso = new Date().toISOString();
  const { data, error } = await admin
    .from("webauthn_challenges")
    .update({ used_at: nowIso })
    .eq("user_id", userId)
    .eq("challenge", challenge)
    .eq("purpose", purpose)
    .is("used_at", null)
    .gt("expires_at", nowIso)
    .select("*")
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
  return { code: "CHECKIN_FAILED", message: msg };
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return json({ error: "METHOD_NOT_ALLOWED" }, 405);

  const authHeader = req.headers.get("Authorization") ?? "";
  if (!authHeader) return json({ error: "UNAUTHORIZED" }, 401);

  const userClient = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
    global: { headers: { Authorization: authHeader } },
  });

  const { data: authData, error: authError } = await userClient.auth.getUser();
  if (authError || !authData.user) return json({ error: "UNAUTHORIZED" }, 401);

  const { data: caller } = await admin
    .from("users")
    .select("id, school_id, full_name, email, role, is_active")
    .eq("id", authData.user.id)
    .single();
  if (!caller || !caller.is_active) {
    return json({ error: "USER_INACTIVE", message: "Учётная запись деактивирована" }, 403);
  }
  if (!caller.school_id) {
    return json({ error: "SCHOOL_NOT_SET", message: "Учётная запись не привязана к школе" }, 400);
  }

  let body: Record<string, unknown>;
  try {
    body = await req.json();
  } catch {
    return json({ error: "BAD_REQUEST" }, 400);
  }

  switch (body.action) {
    case "status": {
      const { data: devices, error } = await admin
        .from("user_biometrics")
        .select("id, credential_id, device_label, rp_id, created_at, last_used_at")
        .eq("user_id", caller.id)
        .order("created_at", { ascending: false });
      if (error) return json({ error: "DB_ERROR", message: error.message }, 400);
      return json({ devices: devices ?? [] });
    }

    case "register_options": {
      let rpId: string;
      try {
        rpId = resolveRpId(req, body.rp_id);
      } catch (e) {
        return json({ error: "INVALID_RP_ID", message: (e as Error).message }, 400);
      }

      const { data: existing } = await admin
        .from("user_biometrics")
        .select("id, device_label")
        .eq("user_id", caller.id);
      if (existing && existing.length > 0) {
        return json(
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
        .lt("expires_at", new Date().toISOString());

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
      if (error) return json({ error: "CHALLENGE_ERROR", message: error.message }, 400);

      return json({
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
      const clientPubKeyB64 = String(body.public_key_spki ?? "").trim();
      const clientAlg = Number(body.public_key_alg ?? -7);
      const deviceLabel = String(body.device_label ?? "Устройство").trim().slice(0, 80) || "Устройство";

      if (!credentialId || !clientDataB64 || !attestationB64) {
        return json({ error: "VALIDATION", message: "Неполные данные регистрации WebAuthn" }, 400);
      }

      const clientDataBytes = base64UrlToBytes(clientDataB64);
      let clientData: { type?: string; challenge?: string; origin?: string };
      try {
        clientData = JSON.parse(new TextDecoder().decode(clientDataBytes));
      } catch {
        return json({ error: "INVALID_CLIENT_DATA" }, 400);
      }

      if (clientData.type !== "webauthn.create" || !clientData.challenge || !clientData.origin) {
        return json({ error: "INVALID_CLIENT_DATA", message: "Неверный формат ответа WebAuthn" }, 400);
      }

      const consumed = await consumeChallenge(caller.id, clientData.challenge, "register");
      if (!consumed) {
        return json(
          { error: "CHALLENGE_EXPIRED", message: "Время подтверждения истекло. Попробуйте привязать заново" },
          400,
        );
      }

      let originUrl: URL;
      try {
        originUrl = new URL(clientData.origin);
      } catch {
        return json({ error: "INVALID_ORIGIN" }, 400);
      }
      const hostOk =
        originUrl.hostname === consumed.rp_id || originUrl.hostname.endsWith(`.${consumed.rp_id}`);
      const schemeOk =
        originUrl.protocol === "https:" ||
        originUrl.hostname === "localhost" ||
        originUrl.hostname === "127.0.0.1";
      if (!hostOk || !schemeOk) {
        return json({ error: "ORIGIN_MISMATCH", message: "Домен ответа WebAuthn не совпадает с сайтом" }, 400);
      }

      // Проверяем, не занят ли этот ключ и нет ли уже привязки
      const { data: dupUser } = await admin
        .from("user_biometrics")
        .select("id")
        .eq("user_id", caller.id)
        .limit(1);
      if (dupUser && dupUser.length > 0) {
        return json(
          {
            error: "DEVICE_ALREADY_BOUND",
            message: "Устройство уже привязано к вашему аккаунту",
          },
          409,
        );
      }

      const attestationBytes = base64UrlToBytes(attestationB64);
      let spki = clientPubKeyB64;
      let alg = clientAlg;
      let signCount = 0;

      try {
        const extracted = extractSpkiFromAttestation(attestationBytes);
        const parsedAuth = parseAuthenticatorData(extracted.authData);
        const expectedHash = await sha256(new TextEncoder().encode(consumed.rp_id));
        if (!equalBytes(parsedAuth.rpIdHash, expectedHash)) {
          return json({ error: "RP_ID_MISMATCH", message: "Неверный идентификатор домена" }, 400);
        }
        if (!parsedAuth.userPresent || !parsedAuth.userVerified) {
          return json({ error: "USER_NOT_VERIFIED", message: "Биометрическая проверка не подтверждена" }, 400);
        }
        signCount = parsedAuth.signCount;
        if (!spki) {
          spki = extracted.spkiBase64Url;
          alg = extracted.alg;
        }
      } catch (extractErr) {
        if (!spki) {
          return json(
            {
              error: "KEY_EXTRACT_FAILED",
              message: `Не удалось извлечь публичный ключ устройства (${(extractErr as Error).message})`,
            },
            400,
          );
        }
      }

      if (![ -7, -257 ].includes(alg)) {
        return json({ error: "UNSUPPORTED_ALG", message: "Неподдерживаемый алгоритм ключа устройства" }, 400);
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
        .select("id, credential_id, device_label, rp_id, created_at, last_used_at")
        .single();

      if (insErr) {
        return json(
          {
            error: "BIND_FAILED",
            message: insErr.message.includes("unique")
              ? "Этот ключ устройства уже используется другим сотрудником"
              : insErr.message,
          },
          400,
        );
      }

      return json({ ok: true, device: inserted });
    }

    case "auth_options": {
      let rpId: string;
      try {
        rpId = resolveRpId(req, body.rp_id);
      } catch (e) {
        return json({ error: "INVALID_RP_ID", message: (e as Error).message }, 400);
      }

      const { data: devices, error } = await admin
        .from("user_biometrics")
        .select("id, credential_id, rp_id, device_label")
        .eq("user_id", caller.id);
      if (error) return json({ error: "DB_ERROR", message: error.message }, 400);
      if (!devices || devices.length === 0) {
        return json(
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
      if (chalErr) return json({ error: "CHALLENGE_ERROR", message: chalErr.message }, 400);

      return json({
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

      if (!credentialId || !authDataB64 || !clientDataB64 || !signatureB64) {
        return json({ error: "VALIDATION", message: "Неполные данные криптоподписи WebAuthn" }, 400);
      }

      const clientDataBytes = base64UrlToBytes(clientDataB64);
      let clientData: { challenge?: string };
      try {
        clientData = JSON.parse(new TextDecoder().decode(clientDataBytes));
      } catch {
        return json({ error: "INVALID_CLIENT_DATA" }, 400);
      }
      if (!clientData.challenge) {
        return json({ error: "INVALID_CLIENT_DATA", message: "Отсутствует challenge" }, 400);
      }

      const consumed = await consumeChallenge(caller.id, clientData.challenge, "authenticate");
      if (!consumed) {
        return json(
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

      if (boundErr || !bound) {
        return json(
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
          authenticatorData: base64UrlToBytes(authDataB64),
          clientDataJSON: clientDataBytes,
          signature: base64UrlToBytes(signatureB64),
          expectedChallenge: consumed.challenge,
          expectedRpId: bound.rp_id,
          prevSignCount: Number(bound.sign_count ?? 0),
        });
        newSignCount = res.newSignCount;
      } catch (verifyErr) {
        return json(
          {
            error: "BIOMETRIC_VERIFY_FAILED",
            message: `Серверная проверка подписи не пройдена (${(verifyErr as Error).message})`,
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
        return json({ ok: true, device_label: bound.device_label });
      }

      const eventType = body.event_type === "check_out" ? "check_out" : body.event_type === "check_in" ? "check_in" : null;
      const lat = Number(body.lat);
      const lng = Number(body.lng);
      const isMocked = Boolean(body.is_mocked);
      if (!eventType || !Number.isFinite(lat) || !Number.isFinite(lng)) {
        return json({ error: "VALIDATION", message: "Некорректные данные события или GPS" }, 400);
      }
      if (isMocked) {
        return json({ error: "MOCK_LOCATION", message: "Обнаружена подмена GPS. Отметка заблокирована" }, 403);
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
        return json({ error: mapped.code, message: mapped.message }, 400);
      }

      return json({ ok: true, log, device_label: bound.device_label });
    }

    case "reset_device": {
      const targetUserId = String(body.user_id ?? caller.id);
      if (!UUID_RE.test(targetUserId)) {
        return json({ error: "VALIDATION", message: "Некорректный ID сотрудника" }, 400);
      }

      if (caller.role !== "admin" && caller.role !== "developer") {
        return json(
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
        return json({ error: "FORBIDDEN" }, 403);
      }
      if (target.role === "developer" && caller.role !== "developer" && target.id !== caller.id) {
        return json(
          { error: "FORBIDDEN", message: "Только разработчик может сбросить ключ разработчика" },
          403,
        );
      }

      await admin.from("user_biometrics").delete().eq("user_id", targetUserId);
      await admin.from("webauthn_challenges").delete().eq("user_id", targetUserId);

      return json({ ok: true });
    }

    default:
      return json({ error: "UNKNOWN_ACTION" }, 400);
  }
});
