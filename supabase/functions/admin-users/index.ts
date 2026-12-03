// Edge Function: управление сотрудниками (только для завуча)
// POST { action: "create", email, password, full_name, role }
// POST { action: "set_active", user_id, is_active }
// POST { action: "reset_password", user_id, password }
//
// Создание пользователей требует service_role-ключа, поэтому выполняется на сервере.

import { createClient } from "npm:@supabase/supabase-js@2";

const allowedOrigin = Deno.env.get("ALLOWED_ORIGIN") || "*";

const corsHeaders = {
  "Access-Control-Allow-Origin": allowedOrigin,
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  ...(allowedOrigin !== "*" ? { Vary: "Origin" } : {}),
};

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return json({ error: "METHOD_NOT_ALLOWED" }, 405);

  const url = Deno.env.get("SUPABASE_URL")!;
  const anonKey = Deno.env.get("SUPABASE_ANON_KEY")!;
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;

  const authHeader = req.headers.get("Authorization") ?? "";
  const userClient = createClient(url, anonKey, {
    global: { headers: { Authorization: authHeader } },
  });
  const admin = createClient(url, serviceKey, { auth: { persistSession: false } });

  // Проверяем, что вызывающий — активный завуч или разработчик
  const { data: authData, error: authError } = await userClient.auth.getUser();
  if (authError || !authData.user) return json({ error: "UNAUTHORIZED" }, 401);

  const { data: caller } = await admin
    .from("users")
    .select("id, school_id, role, is_active")
    .eq("id", authData.user.id)
    .single();
  if (!caller || (caller.role !== "admin" && caller.role !== "developer") || !caller.is_active) {
    return json({ error: "FORBIDDEN" }, 403);
  }

  let body: Record<string, unknown>;
  try {
    body = await req.json();
  } catch {
    return json({ error: "BAD_REQUEST" }, 400);
  }

  const getTargetUser = async (userId: string) => {
    const { data } = await admin
      .from("users")
      .select("id, school_id, role")
      .eq("id", userId)
      .single();
    return data;
  };

  switch (body.action) {
    case "create": {
      const email = String(body.email ?? "").trim().toLowerCase();
      const password = String(body.password ?? "");
      const fullName = String(body.full_name ?? "").trim();
      const role =
        body.role === "developer" && caller.role === "developer"
          ? "developer"
          : body.role === "admin"
            ? "admin"
            : "teacher";
      if (!email || !email.includes("@") || password.length < 8 || !fullName || fullName.length > 120) {
        return json(
          { error: "VALIDATION", message: "Укажите корректный email, ФИО (до 120 символов) и пароль не короче 8 символов" },
          400,
        );
      }

      const { data: created, error } = await admin.auth.admin.createUser({
        email,
        password,
        email_confirm: true,
        user_metadata: { full_name: fullName },
      });
      if (error || !created.user) return json({ error: "CREATE_FAILED", message: error?.message }, 400);

      const { error: insertError } = await admin.from("users").insert({
        id: created.user.id,
        school_id: caller.school_id,
        full_name: fullName,
        email,
        role,
      });
      if (insertError) {
        await admin.auth.admin.deleteUser(created.user.id);
        return json({ error: "CREATE_FAILED", message: insertError.message }, 400);
      }
      return json({ id: created.user.id });
    }

    case "set_active": {
      const userId = String(body.user_id ?? "");
      const isActive = Boolean(body.is_active);
      if (userId === caller.id) return json({ error: "CANNOT_DEMOTE_SELF" }, 400);
      const target = await getTargetUser(userId);
      if (!target || target.school_id !== caller.school_id) return json({ error: "FORBIDDEN" }, 403);
      if (target.role === "developer" && caller.role !== "developer") {
        return json(
          { error: "FORBIDDEN", message: "Только разработчик может управлять учётной записью разработчика" },
          403,
        );
      }

      const { error } = await admin.from("users").update({ is_active: isActive }).eq("id", userId);
      if (error) return json({ error: "UPDATE_FAILED", message: error.message }, 400);
      // Деактивированный сотрудник не может войти в систему и обновлять токен
      const { error: banError } = await admin.auth.admin.updateUserById(userId, {
        ban_duration: isActive ? "none" : "876000h",
      });
      if (banError) return json({ error: "BAN_UPDATE_FAILED", message: banError.message }, 400);
      return json({ ok: true });
    }

    case "reset_password": {
      const userId = String(body.user_id ?? "");
      const password = String(body.password ?? "");
      if (password.length < 8) return json({ error: "VALIDATION", message: "Пароль не короче 8 символов" }, 400);
      const target = await getTargetUser(userId);
      if (!target || target.school_id !== caller.school_id) return json({ error: "FORBIDDEN" }, 403);
      if (target.role === "developer" && caller.role !== "developer") {
        return json(
          { error: "FORBIDDEN", message: "Только разработчик может управлять учётной записью разработчика" },
          403,
        );
      }
      const { error } = await admin.auth.admin.updateUserById(userId, { password });
      if (error) return json({ error: "UPDATE_FAILED", message: error.message }, 400);
      return json({ ok: true });
    }

    case "set_role": {
      const userId = String(body.user_id ?? "");
      const nextRole = String(body.role ?? "");
      if (!["teacher", "admin", "developer"].includes(nextRole)) {
        return json({ error: "VALIDATION", message: "Недопустимая роль" }, 400);
      }
      if (userId === caller.id) return json({ error: "CANNOT_DEMOTE_SELF" }, 400);
      const target = await getTargetUser(userId);
      if (!target || target.school_id !== caller.school_id) return json({ error: "FORBIDDEN" }, 403);
      if ((target.role === "developer" || nextRole === "developer") && caller.role !== "developer") {
        return json(
          { error: "FORBIDDEN", message: "Только разработчик может назначать или снимать роль разработчика" },
          403,
        );
      }
      const { error } = await admin.from("users").update({ role: nextRole }).eq("id", userId);
      if (error) return json({ error: "UPDATE_FAILED", message: error.message }, 400);
      return json({ ok: true, role: nextRole });
    }

    case "bulk_create": {
      const rawItems = Array.isArray(body.items) ? body.items : null;
      if (!rawItems || rawItems.length === 0) {
        return json({ error: "VALIDATION", message: "Список сотрудников пуст" }, 400);
      }
      if (rawItems.length > 100) {
        return json({ error: "VALIDATION", message: "Максимум 100 сотрудников за один импорт" }, 400);
      }

      const results: Array<{
        full_name: string;
        email: string;
        ok: boolean;
        id?: string;
        error?: string;
      }> = [];

      for (const raw of rawItems) {
        const item = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
        const fullName = String(item.full_name ?? "").trim();
        const email = String(item.email ?? "").trim().toLowerCase();
        const password = String(item.password ?? "");
        const role =
          item.role === "developer" && caller.role === "developer"
            ? "developer"
            : item.role === "admin"
              ? "admin"
              : "teacher";

        if (!email || !email.includes("@") || password.length < 8 || !fullName || fullName.length > 120) {
          results.push({
            full_name: fullName || "—",
            email,
            ok: false,
            error: "Некорректный email, ФИО (до 120 символов) или пароль короче 8 символов",
          });
          continue;
        }

        const { data: created, error } = await admin.auth.admin.createUser({
          email,
          password,
          email_confirm: true,
          user_metadata: { full_name: fullName },
        });
        if (error || !created.user) {
          results.push({
            full_name: fullName,
            email,
            ok: false,
            error: error?.message ?? "Ошибка создания учётной записи",
          });
          continue;
        }

        const { error: insertError } = await admin.from("users").insert({
          id: created.user.id,
          school_id: caller.school_id,
          full_name: fullName,
          email,
          role,
        });
        if (insertError) {
          await admin.auth.admin.deleteUser(created.user.id);
          results.push({
            full_name: fullName,
            email,
            ok: false,
            error: insertError.message,
          });
          continue;
        }

        results.push({
          full_name: fullName,
          email,
          ok: true,
          id: created.user.id,
        });
      }

      const createdCount = results.filter((r) => r.ok).length;
      return json({
        results,
        created: createdCount,
        failed: results.length - createdCount,
      });
    }

    default:
      return json({ error: "UNKNOWN_ACTION" }, 400);
  }
});
