// Edge Function: управление сотрудниками (только для завуча и разработчика)
// POST { action: "create", email, password, full_name, role }
// POST { action: "set_active", user_id, is_active }
// POST { action: "reset_password", user_id, password }
// POST { action: "set_role", user_id, role }
// POST { action: "bulk_create", items: [...] }

import { createClient } from "npm:@supabase/supabase-js@2";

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
const EMAIL_RE = /^[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}$/i;
const BULK_BATCH_SIZE = 5;
const MAX_BODY_BYTES = 131_072;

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

function normalizeRole(rawRole: unknown, callerRole: string): "teacher" | "admin" | "developer" {
  if (rawRole === "developer" && callerRole === "developer") return "developer";
  if (rawRole === "admin") return "admin";
  return "teacher";
}

async function getTargetUser(userId: string) {
  if (!UUID_RE.test(userId)) return null;
  const { data } = await admin
    .from("users")
    .select("id, school_id, role")
    .eq("id", userId)
    .single();
  return data;
}

async function createSingleStaff(
  callerSchoolId: string,
  callerRole: string,
  raw: Record<string, unknown>,
): Promise<{
  full_name: string;
  email: string;
  ok: boolean;
  id?: string;
  error?: string;
}> {
  const fullName = String(raw.full_name ?? "").replace(/\s+/g, " ").trim();
  const email = String(raw.email ?? "").trim().toLowerCase();
  const password = String(raw.password ?? "");
  const role = normalizeRole(raw.role, callerRole);

  if (
    !email ||
    email.length > 254 ||
    !EMAIL_RE.test(email) ||
    password.length < 8 ||
    password.length > 128 ||
    !fullName ||
    fullName.length > 120
  ) {
    return {
      full_name: fullName || "—",
      email,
      ok: false,
      error: "Некорректный email, ФИО (1–120 символов) или пароль (8–128 символов)",
    };
  }

  const { data: created, error } = await admin.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
    user_metadata: { full_name: fullName },
  });
  if (error || !created.user) {
    const alreadyExists = (error?.message ?? "").toLowerCase().includes("already");
    return {
      full_name: fullName,
      email,
      ok: false,
      error: alreadyExists ? "Пользователь с таким email уже зарегистрирован" : "Ошибка создания учётной записи",
    };
  }

  const { error: insertError } = await admin.from("users").insert({
    id: created.user.id,
    school_id: callerSchoolId,
    full_name: fullName,
    email,
    role,
  });
  if (insertError) {
    await admin.auth.admin.deleteUser(created.user.id);
    return {
      full_name: fullName,
      email,
      ok: false,
      error: "Не удалось создать профиль сотрудника в школе",
    };
  }

  return {
    full_name: fullName,
    email,
    ok: true,
    id: created.user.id,
  };
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: buildCorsHeaders(req) });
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
    .select("id, school_id, role, is_active")
    .eq("id", authData.user.id)
    .single();
  if (!caller || !caller.school_id || caller.role !== "developer" || !caller.is_active) {
    return json(req, { error: "FORBIDDEN", message: "Управление сотрудниками доступно только разработчику" }, 403);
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
    case "create": {
      const outcome = await createSingleStaff(caller.school_id, caller.role, body);
      if (!outcome.ok) return json(req, { error: "CREATE_FAILED", message: outcome.error }, 400);
      return json(req, { id: outcome.id });
    }

    case "set_active": {
      const userId = String(body.user_id ?? "");
      const isActive = Boolean(body.is_active);
      if (!UUID_RE.test(userId)) return json(req, { error: "VALIDATION", message: "Некорректный ID сотрудника" }, 400);
      if (userId === caller.id) return json(req, { error: "CANNOT_DEMOTE_SELF" }, 400);
      const target = await getTargetUser(userId);
      if (!target || target.school_id !== caller.school_id) return json(req, { error: "FORBIDDEN" }, 403);
      if (target.role === "developer" && caller.role !== "developer") {
        return json(
          req,
          { error: "FORBIDDEN", message: "Только разработчик может управлять учётной записью разработчика" },
          403,
        );
      }

      const { error } = await admin.from("users").update({ is_active: isActive }).eq("id", userId);
      if (error) return json(req, { error: "UPDATE_FAILED", message: "Не удалось изменить статус сотрудника" }, 400);
      const { error: banError } = await admin.auth.admin.updateUserById(userId, {
        ban_duration: isActive ? "none" : "876000h",
      });
      if (banError) return json(req, { error: "BAN_UPDATE_FAILED", message: "Не удалось обновить блокировку входа" }, 400);

      if (!isActive) {
        await admin.from("webauthn_challenges").delete().eq("user_id", userId);
      }
      return json(req, { ok: true });
    }

    case "reset_password": {
      const userId = String(body.user_id ?? "");
      const password = String(body.password ?? "");
      if (!UUID_RE.test(userId)) return json(req, { error: "VALIDATION", message: "Некорректный ID сотрудника" }, 400);
      if (password.length < 8 || password.length > 128) {
        return json(req, { error: "VALIDATION", message: "Пароль должен быть от 8 до 128 символов" }, 400);
      }
      const target = await getTargetUser(userId);
      if (!target || target.school_id !== caller.school_id) return json(req, { error: "FORBIDDEN" }, 403);
      if (target.role === "developer" && caller.role !== "developer") {
        return json(
          req,
          { error: "FORBIDDEN", message: "Только разработчик может управлять учётной записью разработчика" },
          403,
        );
      }
      const { error } = await admin.auth.admin.updateUserById(userId, { password });
      if (error) return json(req, { error: "UPDATE_FAILED", message: "Не удалось обновить пароль" }, 400);
      return json(req, { ok: true });
    }

    case "set_role": {
      const userId = String(body.user_id ?? "");
      const nextRole = String(body.role ?? "");
      if (!UUID_RE.test(userId)) return json(req, { error: "VALIDATION", message: "Некорректный ID сотрудника" }, 400);
      if (!["teacher", "admin", "developer"].includes(nextRole)) {
        return json(req, { error: "VALIDATION", message: "Недопустимая роль" }, 400);
      }
      if (userId === caller.id) return json(req, { error: "CANNOT_DEMOTE_SELF" }, 400);
      const target = await getTargetUser(userId);
      if (!target || target.school_id !== caller.school_id) return json(req, { error: "FORBIDDEN" }, 403);
      if ((target.role === "developer" || nextRole === "developer") && caller.role !== "developer") {
        return json(
          req,
          { error: "FORBIDDEN", message: "Только разработчик может назначать или снимать роль разработчика" },
          403,
        );
      }
      const { error } = await admin.from("users").update({ role: nextRole }).eq("id", userId);
      if (error) return json(req, { error: "UPDATE_FAILED", message: "Не удалось обновить роль сотрудника" }, 400);
      return json(req, { ok: true, role: nextRole });
    }

    case "bulk_create": {
      const rawItems = Array.isArray(body.items) ? body.items : null;
      if (!rawItems || rawItems.length === 0) {
        return json(req, { error: "VALIDATION", message: "Список сотрудников пуст" }, 400);
      }
      if (rawItems.length > 100) {
        return json(req, { error: "VALIDATION", message: "Максимум 100 сотрудников за один импорт" }, 400);
      }

      const results: Array<{
        full_name: string;
        email: string;
        ok: boolean;
        id?: string;
        error?: string;
      }> = [];

      // Батчи по 5 параллельных запросов ускоряют массовый импорт без перегрузки Auth API
      for (let i = 0; i < rawItems.length; i += BULK_BATCH_SIZE) {
        const chunk = rawItems.slice(i, i + BULK_BATCH_SIZE);
        const batchResults = await Promise.all(
          chunk.map((raw) => {
            const item = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
            return createSingleStaff(caller.school_id, caller.role, item);
          }),
        );
        results.push(...batchResults);
      }

      const createdCount = results.filter((r) => r.ok).length;
      return json(req, {
        results,
        created: createdCount,
        failed: results.length - createdCount,
      });
    }

    default:
      return json(req, { error: "UNKNOWN_ACTION" }, 400);
  }
});
