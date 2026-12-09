// Edge Function: регистрация и серверная сверка 128-мерного вектора лица с камерой + GPS.
import { createClient } from "npm:@supabase/supabase-js@2";
import { validateDescriptor, verifyFaceDescriptors } from "./math.ts";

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

const admin = createClient(SUPABASE_URL, SUPABASE_SERVICE_KEY, {
  auth: { persistSession: false },
});

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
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
    .select("id, school_id, full_name, role, is_active")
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

  const isDeveloper = caller.role === "developer";

  switch (body.action) {
    case "status": {
      const { data: profile, error } = await admin
        .from("user_face_profiles")
        .select("id, user_id, school_id, device_label, registered_by, created_at, updated_at, last_used_at")
        .eq("user_id", caller.id)
        .maybeSingle();
      if (error) return json(req, { error: "DB_ERROR", message: "Ошибка загрузки статуса лица" }, 400);
      return json(req, { profile: profile ?? null });
    }

    case "register": {
      const requestedUserId = body.user_id ? String(body.user_id) : caller.id;
      if (!UUID_RE.test(requestedUserId)) {
        return json(req, { error: "VALIDATION", message: "Некорректный ID сотрудника" }, 400);
      }

      const registeringOther = requestedUserId !== caller.id;
      if (registeringOther && !isDeveloper) {
        return json(req, { error: "FORBIDDEN", message: "Регистрировать лицо другого сотрудника может только администратор системы" }, 403);
      }

      const { data: target } = await admin
        .from("users")
        .select("id, school_id, role, is_active")
        .eq("id", requestedUserId)
        .single();
      if (!target || target.school_id !== caller.school_id || !target.is_active) {
        return json(req, { error: "FORBIDDEN", message: "Сотрудник не найден в вашей школе" }, 403);
      }
      if (registeringOther && target.role === "developer" && caller.role !== "developer") {
        return json(req, { error: "FORBIDDEN", message: "Только разработчик может изменять профиль разработчика" }, 403);
      }

      let descriptor: number[];
      try {
        descriptor = validateDescriptor(body.descriptor);
      } catch {
        return json(req, { error: "INVALID_DESCRIPTOR", message: "Не удалось распознать корректные параметры лица. Попробуйте при лучшем освещении" }, 400);
      }

      const deviceLabel =
        String(body.device_label ?? "Камера")
          .replace(/[^\p{L}\p{N}\s()._-]/gu, "")
          .trim()
          .slice(0, 60) || "Камера";

      // Обычный учитель не может перезаписать уже зарегистрированное лицо (только разработчик/администратор)
      const { data: existing } = await admin
        .from("user_face_profiles")
        .select("id")
        .eq("user_id", target.id)
        .maybeSingle();

      if (existing && !isDeveloper) {
        return json(
          req,
          {
            error: "FACE_ALREADY_REGISTERED",
            message: "Ваше лицо уже сохранено в базе. Для обновления обратитесь к администратору",
          },
          409,
        );
      }

      const nowIso = new Date().toISOString();
      const { data: saved, error: saveErr } = await admin
        .from("user_face_profiles")
        .upsert(
          {
            user_id: target.id,
            school_id: target.school_id,
            descriptor,
            device_label: deviceLabel,
            registered_by: caller.id,
            updated_at: nowIso,
            last_used_at: nowIso,
          },
          { onConflict: "user_id" },
        )
        .select("id, user_id, school_id, device_label, registered_by, created_at, updated_at, last_used_at")
        .single();

      if (saveErr) {
        return json(req, { error: "SAVE_FAILED", message: "Не удалось сохранить профиль лица в базе" }, 400);
      }

      return json(req, { ok: true, profile: saved });
    }

    case "verify_only":
    case "verify_and_checkin": {
      let live1: number[];
      let live2: number[] | null = null;
      try {
        live1 = validateDescriptor(body.descriptor);
        if (body.descriptor_2 !== undefined && body.descriptor_2 !== null) {
          live2 = validateDescriptor(body.descriptor_2);
        }
      } catch {
        return json(req, { error: "INVALID_DESCRIPTOR", message: "Лицо не распознано. Держите лицо в центре овала и повторите" }, 400);
      }

      const { data: stored, error: storedErr } = await admin
        .from("user_face_profiles")
        .select("id, descriptor, device_label")
        .eq("user_id", caller.id)
        .maybeSingle();

      if (storedErr || !stored) {
        return json(
          req,
          {
            error: "NO_FACE_PROFILE",
            message: "Ваше лицо ещё не зарегистрировано в базе. Нажмите «Зарегистрировать лицо (камера)»",
          },
          404,
        );
      }

      let storedVec: number[];
      try {
        storedVec = validateDescriptor(stored.descriptor);
      } catch {
        return json(req, { error: "CORRUPTED_PROFILE", message: "Повреждённый профиль лица в базе. Попросите администратора сбросить профиль" }, 500);
      }

      let outcome;
      try {
        outcome = verifyFaceDescriptors({
          stored: storedVec,
          live1,
          live2,
          requireTwoLiveFrames: body.action === "verify_and_checkin",
        });
      } catch (e) {
        const code = (e as Error).message;
        const msg =
          code === "STATIC_FRAME_DETECTED"
            ? "Обнаружен статичный кадр. Держите камеру в руках и слегка поверните голову"
            : code === "FACE_MOVED_TOO_MUCH"
              ? "Слишком сильное движение во время сканирования. Посмотрите прямо в камеру"
              : "Требуется 2 живых кадра с камеры для подтверждения";
        return json(req, { error: code, message: msg }, 403);
      }

      if (!outcome.matched) {
        return json(
          req,
          {
            error: "FACE_MISMATCH",
            similarity: outcome.similarity,
            distance: outcome.distance,
            message: `Лицо не совпало с базой (сходство ${outcome.similarity}%). Встаньте лицом к свету и повторите`,
          },
          403,
        );
      }

      await admin
        .from("user_face_profiles")
        .update({ last_used_at: new Date().toISOString() })
        .eq("id", stored.id);

      if (body.action === "verify_only") {
        return json(req, {
          ok: true,
          similarity: outcome.similarity,
          distance: outcome.distance,
          device_label: stored.device_label,
        });
      }

      const eventType =
        body.event_type === "check_out" ? "check_out" : body.event_type === "check_in" ? "check_in" : null;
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
        p_credential_id: `face:${stored.id}`,
      });
      if (rpcErr) {
        const mapped = translateDbError(rpcErr.message);
        return json(req, { error: mapped.code, message: mapped.message }, 400);
      }

      return json(req, {
        ok: true,
        log,
        similarity: outcome.similarity,
        distance: outcome.distance,
        device_label: stored.device_label,
      });
    }

    case "reset_face": {
      const targetUserId = String(body.user_id ?? caller.id);
      if (!UUID_RE.test(targetUserId)) {
        return json(req, { error: "VALIDATION", message: "Некорректный ID сотрудника" }, 400);
      }
      if (!isDeveloper) {
        return json(req, { error: "FORBIDDEN", message: "Сбросить профиль лица может только администратор системы" }, 403);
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
        return json(req, { error: "FORBIDDEN", message: "Только разработчик может сбросить профиль разработчика" }, 403);
      }

      await admin.from("user_face_profiles").delete().eq("user_id", targetUserId);
      return json(req, { ok: true });
    }

    default:
      return json(req, { error: "UNKNOWN_ACTION" }, 400);
  }
});
