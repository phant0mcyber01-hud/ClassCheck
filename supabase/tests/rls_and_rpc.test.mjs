import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { PGlite } from "@electric-sql/pglite";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const migrationPath = path.resolve(__dirname, "../migrations/20261117000001_init_schema.sql");
const migration = fs.readFileSync(migrationPath, "utf8");

const ADMIN_1 = "11111111-1111-1111-1111-111111111111";
const TEACHER_1 = "22222222-2222-2222-2222-222222222222";
const TEACHER_OTHER = "44444444-4444-4444-4444-444444444444";
const SCHOOL_1 = "33333333-3333-3333-3333-333333333333";
const SCHOOL_2 = "55555555-5555-5555-5555-555555555555";

async function createDb() {
  const db = new PGlite();
  await db.exec(`
    create role anon;
    create role authenticated;
    create schema auth;
    create table auth.users (id uuid primary key);
    create function auth.uid() returns uuid language sql stable as $$
      select nullif(current_setting('request.jwt.sub', true), '')::uuid
    $$;
    grant usage on schema auth to authenticated;
    grant execute on function auth.uid() to authenticated;
    create publication supabase_realtime;
  `);

  await db.exec(migration.replace("create extension if not exists pgcrypto;", ""));

  await db.exec(`
    insert into auth.users values ('${ADMIN_1}'), ('${TEACHER_1}'), ('${TEACHER_OTHER}');
    insert into schools (id, name, latitude, longitude, radius_meters, work_start_time, timezone) values
      ('${SCHOOL_1}', 'Школа №1', 55.751244, 37.618423, 80, '08:30', 'Europe/Moscow'),
      ('${SCHOOL_2}', 'Школа №2', 59.939095, 30.315868, 80, '08:30', 'Europe/Moscow');
    insert into users (id, school_id, full_name, role) values
      ('${ADMIN_1}', '${SCHOOL_1}', 'Завуч Первый', 'admin'),
      ('${TEACHER_1}', '${SCHOOL_1}', 'Учитель Первый', 'teacher'),
      ('${TEACHER_OTHER}', '${SCHOOL_2}', 'Учитель Другой Школы', 'teacher');
    grant usage on schema public to authenticated;
  `);

  async function as(uid, sql, params = []) {
    await db.exec(`set role authenticated; select set_config('request.jwt.sub', '${uid}', false);`);
    try {
      return await db.query(sql, params);
    } finally {
      await db.exec("reset role;");
    }
  }

  return { db, as };
}

test("геозона, anti-spoofing и чередование приход/уход", async () => {
  const { as } = await createDb();

  await assert.rejects(
    as(TEACHER_1, "select register_attendance('check_in', 55.76, 37.618423)"),
    /OUT_OF_ZONE/,
  );

  await assert.rejects(
    as(TEACHER_1, "select register_attendance('check_in', 55.7513, 37.6185, true)"),
    /MOCK_LOCATION/,
  );

  await assert.rejects(
    as(TEACHER_1, "select register_attendance('check_out', 55.7513, 37.6185)"),
    /NOT_CHECKED_IN/,
  );

  const checkIn = await as(TEACHER_1, "select * from register_attendance('check_in', 55.7513, 37.6185)");
  assert.equal(checkIn.rows[0].event_type, "check_in");
  assert.equal(checkIn.rows[0].is_manual, false);
  assert.ok(checkIn.rows[0].distance_to_school < 80);

  await assert.rejects(
    as(TEACHER_1, "select register_attendance('check_in', 55.7513, 37.6185)"),
    /ALREADY_CHECKED_IN/,
  );

  await as(TEACHER_1, "select register_attendance('check_out', 55.7513, 37.6185)");
  const today = await as(TEACHER_1, "select * from get_my_today()");
  assert.equal(today.rows[0].last_event, "check_out");
  assert.ok(today.rows[0].first_in);
});

test("RLS: разграничение прав учителя, завуча и разных школ", async () => {
  const { as } = await createDb();

  // Прямая запись запрещена
  await assert.rejects(
    as(TEACHER_1, `insert into attendance_logs (user_id, event_type) values ('${TEACHER_1}', 'check_in')`),
    /permission denied/,
  );

  // Учитель не имеет доступа к админским RPC
  await assert.rejects(as(TEACHER_1, "select get_presence()"), /FORBIDDEN/);
  await assert.rejects(
    as(TEACHER_1, `select admin_create_log('${TEACHER_1}', 'check_in', '2026-11-16 08:00', 'x')`),
    /FORBIDDEN/,
  );

  // Учитель видит только себя; завуч — только свою школу (2 из 3 пользователей)
  const teacherUsers = await as(TEACHER_1, "select count(*)::int as c from users");
  assert.equal(teacherUsers.rows[0].c, 1);

  const adminUsers = await as(ADMIN_1, "select count(*)::int as c from users");
  assert.equal(adminUsers.rows[0].c, 2);

  // Завуч не может править отметки чужой школы
  await assert.rejects(
    as(ADMIN_1, `select admin_create_log('${TEACHER_OTHER}', 'check_in', '2026-11-16 08:00', 'Тест')`),
    /FORBIDDEN/,
  );

  // Завуч не может деактивировать себя
  await assert.rejects(
    as(ADMIN_1, `update users set is_active = false where id = '${ADMIN_1}'`),
    /CANNOT_DEMOTE_SELF/,
  );
});

test("ручная корректировка, аудит истории, табель и аннулирование", async () => {
  const { as } = await createDb();

  await assert.rejects(
    as(ADMIN_1, `select admin_create_log('${TEACHER_1}', 'check_in', '2026-11-16 08:00', '   ')`),
    /REASON_REQUIRED/,
  );

  const created = await as(
    ADMIN_1,
    `select * from admin_create_log('${TEACHER_1}', 'check_in', '2026-11-16 08:45', 'Забыл телефон')`,
  );
  assert.equal(created.rows[0].is_manual, true);
  assert.equal(created.rows[0].edited_by, ADMIN_1);

  await as(
    ADMIN_1,
    `select * from admin_create_log('${TEACHER_1}', 'check_out', '2026-11-16 15:00', 'Забыл телефон')`,
  );
  await as(
    ADMIN_1,
    `select * from admin_update_log('${created.rows[0].id}', '2026-11-16 08:15', 'Сбой датчика GPS')`,
  );

  const history = await as(
    ADMIN_1,
    "select action, reason from attendance_log_history order by edited_at",
  );
  assert.deepEqual(
    history.rows.map((r) => r.action),
    ["create", "create", "update"],
  );

  // 08:15 -> 15:00 = 405 минут
  const timesheet = await as(
    ADMIN_1,
    "select worked_minutes, has_manual from get_timesheet('2026-11-16', '2026-11-16')",
  );
  assert.equal(timesheet.rows[0].worked_minutes, 405);
  assert.equal(timesheet.rows[0].has_manual, true);

  // Учитель при попытке запросить табель завуча получает только пусто/свои записи
  const teacherTs = await as(
    TEACHER_1,
    `select * from get_timesheet('2026-11-16', '2026-11-16', '${ADMIN_1}')`,
  );
  assert.equal(teacherTs.rows[0].worked_minutes, 405);

  // Аннулирование исключает запись из расчётов, сохраняя в истории
  await as(ADMIN_1, `select admin_annul_log('${created.rows[0].id}', 'Ошибочная запись')`);
  const afterAnnul = await as(
    ADMIN_1,
    "select worked_minutes from get_timesheet('2026-11-16', '2026-11-16')",
  );
  assert.equal(afterAnnul.rows[0].worked_minutes, 0);

  const presence = await as(ADMIN_1, "select full_name, status from get_presence('2026-11-16')");
  assert.equal(presence.rows.find((r) => r.full_name === "Учитель Первый").status, "finished");
});
