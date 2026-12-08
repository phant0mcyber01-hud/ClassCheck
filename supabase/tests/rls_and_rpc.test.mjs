import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { PGlite } from "@electric-sql/pglite";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const migration1 = fs.readFileSync(
  path.resolve(__dirname, "../migrations/20261117000001_init_schema.sql"),
  "utf8",
);
const migration2 = fs.readFileSync(
  path.resolve(__dirname, "../migrations/20261122000002_dev_telemetry_and_role.sql"),
  "utf8",
);
const migration3 = fs.readFileSync(
  path.resolve(__dirname, "../migrations/20261122000003_security_pii_hardening.sql"),
  "utf8",
);
const migration4 = fs.readFileSync(
  path.resolve(__dirname, "../migrations/20261123000001_review_security_fixes.sql"),
  "utf8",
);
const migration5 = fs.readFileSync(
  path.resolve(__dirname, "../migrations/20261203000001_polygon_geofence.sql"),
  "utf8",
);
const migration6 = fs.readFileSync(
  path.resolve(__dirname, "../migrations/20261204000001_backend_performance_and_rls_opt.sql"),
  "utf8",
);
const migration7 = fs.readFileSync(
  path.resolve(__dirname, "../migrations/20261204000002_webauthn_biometrics.sql"),
  "utf8",
);
const migration8 = fs.readFileSync(
  path.resolve(__dirname, "../migrations/20261204000003_security_audit_fixes.sql"),
  "utf8",
);
const migration9 = fs.readFileSync(
  path.resolve(__dirname, "../migrations/20261206000001_face_recognition.sql"),
  "utf8",
);
const migration10 = fs.readFileSync(
  path.resolve(__dirname, "../migrations/20261207000001_attendance_requests.sql"),
  "utf8",
);
const migration11 = fs.readFileSync(
  path.resolve(__dirname, "../migrations/20261208000001_developer_full_admin_roles.sql"),
  "utf8",
);
const migration12 = fs.readFileSync(
  path.resolve(__dirname, "../migrations/20261208000002_school_branches.sql"),
  "utf8",
);

const ADMIN_1 = "11111111-1111-1111-1111-111111111111";
const TEACHER_1 = "22222222-2222-2222-2222-222222222222";
const TEACHER_OTHER = "44444444-4444-4444-4444-444444444444";
const DEV_1 = "66666666-6666-6666-6666-666666666666";
const DEV_2 = "77777777-7777-7777-7777-777777777777";
const SCHOOL_1 = "33333333-3333-3333-3333-333333333333";
const SCHOOL_2 = "55555555-5555-5555-5555-555555555555";

async function createDb() {
  const db = new PGlite();
  await db.exec(`
    create role anon;
    create role authenticated;
    create role service_role;
    create schema auth;
    create table auth.users (id uuid primary key);
    create function auth.uid() returns uuid language sql stable as $$
      select nullif(current_setting('request.jwt.sub', true), '')::uuid
    $$;
    grant usage on schema auth to authenticated, service_role;
    grant execute on function auth.uid() to authenticated, service_role;
    create publication supabase_realtime;
  `);

  await db.exec(migration1.replace("create extension if not exists pgcrypto;", ""));
  await db.exec(migration2);
  await db.exec(migration3);
  await db.exec(migration4);
  await db.exec(migration5);
  await db.exec(migration6);
  await db.exec(migration7);
  await db.exec(migration8);
  await db.exec(migration9);
  await db.exec(migration10);
  await db.exec(migration11);
  await db.exec(migration12);

  await db.exec(`
    insert into auth.users values ('${ADMIN_1}'), ('${TEACHER_1}'), ('${TEACHER_OTHER}'), ('${DEV_1}'), ('${DEV_2}');
    insert into schools (id, name, latitude, longitude, radius_meters, work_start_time, timezone) values
      ('${SCHOOL_1}', 'Школа №1', 55.751244, 37.618423, 80, '08:30', 'Europe/Moscow'),
      ('${SCHOOL_2}', 'Школа №2', 59.939095, 30.315868, 80, '08:30', 'Europe/Moscow');
    insert into users (id, school_id, full_name, email, role) values
      ('${ADMIN_1}', '${SCHOOL_1}', 'Завуч Первый', 'admin@school.ru', 'admin'),
      ('${TEACHER_1}', '${SCHOOL_1}', 'Учитель Первый', 'teacher@school.ru', 'teacher'),
      ('${TEACHER_OTHER}', '${SCHOOL_2}', 'Учитель Другой Школы', 'other@school.ru', 'teacher'),
      ('${DEV_1}', '${SCHOOL_1}', 'Разработчик', 'dev@school.ru', 'developer'),
      ('${DEV_2}', '${SCHOOL_2}', 'Разработчик 2', 'dev2@school.ru', 'developer');
    grant usage on schema public to authenticated, service_role;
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

test("RLS: разграничение прав учителя, завуча, разработчика и разных школ", async () => {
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

  // Учитель видит только себя; завуч — всех 3 сотрудников своей школы
  const teacherUsers = await as(TEACHER_1, "select count(*)::int as c from users");
  assert.equal(teacherUsers.rows[0].c, 1);

  const adminUsers = await as(ADMIN_1, "select count(*)::int as c from users");
  assert.equal(adminUsers.rows[0].c, 3);

  // Разработчик имеет права завуча + is_developer()
  const devFlags = await as(DEV_1, "select is_admin() as adm, is_developer() as dev");
  assert.equal(devFlags.rows[0].adm, true);
  assert.equal(devFlags.rows[0].dev, true);

  // Разработчик не может править отметки чужой школы и не может деактивировать себя
  await assert.rejects(
    as(DEV_1, `select admin_create_log('${TEACHER_OTHER}', 'check_in', '2026-11-16 08:00', 'Тест')`),
    /FORBIDDEN/,
  );
  await assert.rejects(
    as(DEV_1, `update users set is_active = false where id = '${DEV_1}'`),
    /CANNOT_DEMOTE_SELF/,
  );
});

test("телеметрия: запись от учителя, чтение и удаление только разработчиком", async () => {
  const { as } = await createDb();

  const logId = await as(
    TEACHER_1,
    `select log_telemetry('error', 'gps.timeout', 'GPS timeout test', 'iPhone (iOS)', 'Safari', '/checkin', '{"acc":45}'::jsonb) as id`,
  );
  assert.ok(logId.rows[0].id);

  // Обычный учитель и обычный завуч не видят телеметрию разработчика
  const teacherRows = await as(TEACHER_1, "select count(*)::int as c from app_telemetry_logs");
  assert.equal(teacherRows.rows[0].c, 0);

  const adminRows = await as(ADMIN_1, "select count(*)::int as c from app_telemetry_logs");
  assert.equal(adminRows.rows[0].c, 0);

  // Прямая вставка запрещена
  await assert.rejects(
    as(TEACHER_1, `insert into app_telemetry_logs (level, event_name) values ('info', 'hack')`),
    /permission denied/,
  );

  // Разработчик видит событие, кто его вызвал, платформу и ошибку
  const devRows = await as(
    DEV_1,
    "select user_name, user_email, user_role, level, event_name, platform, metadata from app_telemetry_logs",
  );
  assert.equal(devRows.rows.length, 1);
  assert.equal(devRows.rows[0].user_name, "Учитель Первый");
  assert.equal(devRows.rows[0].user_email, "teacher@school.ru");
  assert.equal(devRows.rows[0].level, "error");
  assert.equal(devRows.rows[0].platform, "iPhone (iOS)");

  // Разработчик может очистить логи
  await as(DEV_1, "delete from app_telemetry_logs");
  const afterDelete = await as(DEV_1, "select count(*)::int as c from app_telemetry_logs");
  assert.equal(afterDelete.rows[0].c, 0);
});

test("ручная корректировка, аудит истории, табель и аннулирование", async () => {
  const { as } = await createDb();

  await assert.rejects(
    as(DEV_1, `select admin_create_log('${TEACHER_1}', 'check_in', '2026-11-16 08:00', '   ')`),
    /REASON_REQUIRED/,
  );

  const created = await as(
    DEV_1,
    `select * from admin_create_log('${TEACHER_1}', 'check_in', '2026-11-16 08:45', 'Забыл телефон')`,
  );
  assert.equal(created.rows[0].is_manual, true);
  assert.equal(created.rows[0].edited_by, DEV_1);

  await as(
    DEV_1,
    `select * from admin_create_log('${TEACHER_1}', 'check_out', '2026-11-16 15:00', 'Забыл телефон')`,
  );
  await as(
    DEV_1,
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

  // 08:15 -> 15:00 = 405 минут (завуч видит отчёт get_timesheet)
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
  await as(DEV_1, `select admin_annul_log('${created.rows[0].id}', 'Ошибочная запись')`);
  const afterAnnul = await as(
    ADMIN_1,
    "select worked_minutes from get_timesheet('2026-11-16', '2026-11-16')",
  );
  assert.equal(afterAnnul.rows[0].worked_minutes, 0);

  const presence = await as(ADMIN_1, "select full_name, status from get_presence('2026-11-16')");
  assert.equal(presence.rows.find((r) => r.full_name === "Учитель Первый").status, "finished");
});

test("защита от эскалации привилегий, изоляция телеметрии по школам, очистка ПДн и округление GPS", async () => {
  const { as } = await createDb();

  // Прямой вызов внутреннего хелпера admin_assert_access запрещён
  await assert.rejects(
    as(ADMIN_1, `select admin_assert_access('${TEACHER_1}')`),
    /permission denied/,
  );

  // Завуч вообще не может изменять таблицу users (RLS блокирует update)
  const updSelf = await as(ADMIN_1, `update users set role = 'developer' where id = '${ADMIN_1}' returning id`);
  assert.equal(updSelf.rows.length, 0);
  const updDev = await as(ADMIN_1, `update users set is_active = false where id = '${DEV_1}' returning id`);
  assert.equal(updDev.rows.length, 0);

  // Очистка секретов, JWT и координат в телеметрии на сервере
  const secretJwt = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiIxMjM0NTYifQ.sig_part_abc";
  await as(
    TEACHER_1,
    `select log_telemetry(
      'error',
      'auth.debug',
      $1,
      'Android',
      'Chrome',
      '/login?token=secret123&next=/checkin',
      '{"password":"secret","token":"tok","lat":55.751244,"lng":37.618423,"screen":"checkin"}'::jsonb
    )`,
    [`Failed with ${secretJwt} and password=MyPassword123!`],
  );

  const dev1Logs = await as(DEV_1, "select message, route, metadata from app_telemetry_logs");
  assert.equal(dev1Logs.rows.length, 1);
  assert.ok(dev1Logs.rows[0].message.includes("[JWT_REDACTED]"));
  assert.ok(!dev1Logs.rows[0].message.includes(secretJwt));
  assert.ok(dev1Logs.rows[0].message.includes("password=[REDACTED]"));
  assert.ok(!dev1Logs.rows[0].message.includes("MyPassword123!"));
  assert.ok(dev1Logs.rows[0].route.includes("token=[REDACTED]&next=/checkin"));
  assert.deepEqual(dev1Logs.rows[0].metadata, { screen: "checkin" });

  // Изоляция телеметрии между школами
  await as(
    TEACHER_OTHER,
    `select log_telemetry('info', 'school2.open', 'School 2 event', 'iPhone (iOS)', 'Safari', '/checkin', '{}'::jsonb)`,
  );

  const dev1SeeAll = await as(DEV_1, "select event_name from app_telemetry_logs");
  assert.deepEqual(
    dev1SeeAll.rows.map((r) => r.event_name),
    ["auth.debug"],
  );

  const dev2SeeAll = await as(DEV_2, "select event_name from app_telemetry_logs");
  assert.deepEqual(
    dev2SeeAll.rows.map((r) => r.event_name),
    ["school2.open"],
  );

  // Удаление логов разработчиком Школы №1 не затрагивает Школу №2
  await as(DEV_1, "delete from app_telemetry_logs");
  const dev2AfterDev1Delete = await as(DEV_2, "select count(*)::int as c from app_telemetry_logs");
  assert.equal(dev2AfterDev1Delete.rows[0].c, 1);

  // Округление сохранённых координат до 4 знаков после запятой (~11 м) при сохранении точной проверки геозоны
  const mark = await as(TEACHER_1, "select client_lat, client_lng, distance_to_school from register_attendance('check_in', 55.751299, 37.618499)");
  assert.equal(mark.rows[0].client_lat, 55.7513);
  assert.equal(mark.rows[0].client_lng, 37.6185);
});

test("ревью-фиксы: рекурсивная очистка JSONB, защита protect_self_admin, school_id IS NULL и запрет логов для неактивных", async () => {
  const { db, as } = await createDb();

  // Прямой вызов триггерной функции protect_self_admin запрещён для authenticated и anon
  const perms = await db.query(
    `select
       has_function_privilege('anon', 'public.protect_self_admin()', 'EXECUTE') as anon_exec,
       has_function_privilege('authenticated', 'public.protect_self_admin()', 'EXECUTE') as auth_exec`,
  );
  assert.equal(perms.rows[0].anon_exec, false);
  assert.equal(perms.rows[0].auth_exec, false);

  // Рекурсивная очистка вложенных объектов, массивов и строковых значений внутри metadata
  const jwt = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiIxIn0.sig_val";
  await as(
    TEACHER_1,
    `select log_telemetry(
      'error',
      'nested.test',
      'ok',
      'Android',
      'Chrome',
      '/checkin',
      $1::jsonb
    )`,
    [
      JSON.stringify({
        nested: { password: "123", token: "abc", lat: 55.75, safe: "keep" },
        items: [{ secret: "s", note: `Bearer token=xyz and ${jwt}` }],
      }),
    ],
  );

  const logs = await as(DEV_1, "select metadata from app_telemetry_logs where event_name = 'nested.test'");
  assert.equal(logs.rows.length, 1);
  assert.deepEqual(logs.rows[0].metadata, {
    nested: { safe: "keep" },
    items: [{ note: "Bearer token=[REDACTED] and [JWT_REDACTED]" }],
  });

  // Запись с school_id IS NULL от чужого пользователя не видна разработчику другой школы
  await db.exec(`
    insert into app_telemetry_logs (user_id, school_id, user_name, level, event_name, message)
    values ('${TEACHER_OTHER}', null, 'Чужой', 'info', 'orphan.event', 'secret')
  `);
  const dev1Orphan = await as(DEV_1, "select count(*)::int as c from app_telemetry_logs where event_name = 'orphan.event'");
  assert.equal(dev1Orphan.rows[0].c, 0);

  // Деактивированный пользователь не может писать телеметрию
  await as(DEV_1, `update users set is_active = false where id = '${TEACHER_1}'`);
  await assert.rejects(
    as(TEACHER_1, `select log_telemetry('info', 'after.ban', 'should fail')`),
    /USER_INACTIVE/,
  );
});

test("полигональная геозона (4-угольник и 5-угольник): валидация, попадание внутрь, выход за пределы и откат на круг", async () => {
  const { as } = await createDb();

  // Менее 3 вершин запрещено CHECK-ограничением
  await assert.rejects(
    as(
      DEV_1,
      `update schools set geofence_polygon = '[[55.75, 37.61], [55.76, 37.62]]'::jsonb where id = '${SCHOOL_1}'`,
    ),
    /schools_geofence_polygon_check/,
  );

  // 4-угольник вокруг точки 55.751244, 37.618423
  const quad = [
    [55.7518, 37.6176],
    [55.7518, 37.6192],
    [55.7506, 37.6192],
    [55.7506, 37.6176],
  ];
  await as(
    DEV_1,
    `update schools set geofence_polygon = $1::jsonb where id = '${SCHOOL_1}'`,
    [JSON.stringify(quad)],
  );

  // Внутри 4-угольника — успех, дистанция 0
  const insideQuad = await as(
    TEACHER_1,
    "select distance_to_school from register_attendance('check_in', 55.751244, 37.618423, false)",
  );
  assert.equal(insideQuad.rows[0].distance_to_school, 0);

  // Снаружи 4-угольника — отказ OUT_OF_ZONE
  await assert.rejects(
    as(TEACHER_1, "select register_attendance('check_out', 55.7530, 37.618423, false)"),
    /OUT_OF_ZONE:\d+/,
  );

  // 5-угольник вокруг центра
  const pentagon = [
    [55.7520, 37.6184],
    [55.7515, 37.6195],
    [55.7506, 37.6191],
    [55.7506, 37.6177],
    [55.7515, 37.6173],
  ];
  await as(
    DEV_1,
    `update schools set geofence_polygon = $1::jsonb where id = '${SCHOOL_1}'`,
    [JSON.stringify(pentagon)],
  );

  // Внутри 5-угольника — успех (check_out)
  const insidePent = await as(
    TEACHER_1,
    "select event_type, distance_to_school from register_attendance('check_out', 55.7512, 37.6184, false)",
  );
  assert.equal(insidePent.rows[0].event_type, "check_out");
  assert.equal(insidePent.rows[0].distance_to_school, 0);

  // Откат на круговой радиус при geofence_polygon = null
  await as(DEV_1, `update schools set geofence_polygon = null where id = '${SCHOOL_1}'`);
  const circleFallback = await as(
    TEACHER_1,
    "select event_type from register_attendance('check_in', 55.751244, 37.618423, false)",
  );
  assert.equal(circleFallback.rows[0].event_type, "check_in");
});

test("WebAuthn user_biometrics, challenges, RLS и register_verified_attendance", async () => {
  const { db, as } = await createDb();

  // Вставляем устройства двух разных школ от имени БД (service_role)
  await db.exec(`
    insert into public.user_biometrics (user_id, school_id, credential_id, public_key_spki, public_key_alg, device_label, rp_id) values
      ('${TEACHER_1}', '${SCHOOL_1}', 'cred-t1', 'spki-t1', -7, 'iPhone (iOS)', 'phant0mcyber01-hud.github.io'),
      ('${TEACHER_OTHER}', '${SCHOOL_2}', 'cred-other', 'spki-other', -7, 'Android', 'phant0mcyber01-hud.github.io');
    insert into public.webauthn_challenges (user_id, purpose, challenge, rp_id, expires_at) values
      ('${TEACHER_1}', 'authenticate', 'chal-123', 'phant0mcyber01-hud.github.io', now() + interval '2 minutes');
  `);

  // Учитель 1 видит только своё устройство; Админ 1 видит только устройства своей школы
  const t1Bio = await as(TEACHER_1, "select credential_id from user_biometrics");
  assert.equal(t1Bio.rows.length, 1);
  assert.equal(t1Bio.rows[0].credential_id, "cred-t1");

  const a1Bio = await as(ADMIN_1, "select user_id, credential_id from user_biometrics");
  assert.equal(a1Bio.rows.length, 1);
  assert.equal(a1Bio.rows[0].credential_id, "cred-t1");

  // Прямая запись/удаление в user_biometrics запрещены для authenticated
  await assert.rejects(
    as(TEACHER_1, `delete from user_biometrics where user_id = '${TEACHER_1}'`),
    /permission denied/,
  );
  await assert.rejects(
    as(
      ADMIN_1,
      `insert into user_biometrics (user_id, school_id, credential_id, public_key_spki, rp_id) values ('${ADMIN_1}', '${SCHOOL_1}', 'fake', 'fake', 'x')`,
    ),
    /permission denied/,
  );

  // webauthn_challenges полностью закрыта от authenticated
  await assert.rejects(as(TEACHER_1, "select * from webauthn_challenges"), /permission denied/);
  await assert.rejects(as(ADMIN_1, "select * from webauthn_challenges"), /permission denied/);

  // authenticated не может напрямую вызвать register_verified_attendance
  await assert.rejects(
    as(
      TEACHER_1,
      `select * from register_verified_attendance('${TEACHER_1}', 'check_in', 55.751244, 37.618423, 'cred-t1')`,
    ),
    /permission denied/,
  );

  // service_role успешно фиксирует серверно подтверждённую отметку
  await db.exec("set role service_role;");
  let verifiedRes;
  try {
    verifiedRes = await db.query(
      `select event_type, biometric_verified, credential_id from register_verified_attendance('${TEACHER_1}', 'check_in', 55.751244, 37.618423, 'cred-t1')`,
    );
  } finally {
    await db.exec("reset role;");
  }
  assert.equal(verifiedRes.rows[0].event_type, "check_in");
  assert.equal(verifiedRes.rows[0].biometric_verified, true);
  assert.equal(verifiedRes.rows[0].credential_id, "cred-t1");
});

test("security audit: уникальность устройства, запрет обхода через register_attendance, валидация timezone/ФИО/периода", async () => {
  const { db, as } = await createDb();

  await db.exec(`
    insert into public.user_biometrics (user_id, school_id, credential_id, public_key_spki, public_key_alg, device_label, rp_id)
    values ('${TEACHER_1}', '${SCHOOL_1}', 'cred-unique-1', 'spki-1', -7, 'iPhone (iOS)', 'phant0mcyber01-hud.github.io');
  `);

  // 1. Попытка привязать второй телефон к тому же учителю блокируется уникальным индексом БД (защита от TOCTOU)
  await assert.rejects(
    db.exec(`
      insert into public.user_biometrics (user_id, school_id, credential_id, public_key_spki, public_key_alg, device_label, rp_id)
      values ('${TEACHER_1}', '${SCHOOL_1}', 'cred-unique-2', 'spki-2', -7, 'Android', 'phant0mcyber01-hud.github.io');
    `),
    /duplicate key value|unique/i,
  );

  // 2. Попытка обойти привязанный WebAuthn-ключ прямым вызовом старого register_attendance блокируется
  await assert.rejects(
    as(TEACHER_1, "select * from register_attendance('check_in', 55.751244, 37.618423, false)"),
    /BIOMETRIC_DEVICE_BOUND/,
  );

  // 3. Невалидный часовой пояс или пустое имя школы отклоняются триггером (защита от поломки всех RPC школы)
  await assert.rejects(
    as(DEV_1, `update schools set timezone = 'Not/A_Real_Timezone' where id = '${SCHOOL_1}'`),
    /INVALID_TIMEZONE/,
  );
  await assert.rejects(
    as(DEV_1, `update schools set name = '   ' where id = '${SCHOOL_1}'`),
    /INVALID_SCHOOL_NAME/,
  );

  // Валидный часовой пояс сохраняется без ошибок
  await as(DEV_1, `update schools set timezone = 'Asia/Tashkent' where id = '${SCHOOL_1}'`);

  // 4. Пустое ФИО сотрудника отклоняется
  await assert.rejects(
    as(DEV_1, `update users set full_name = '   ' where id = '${TEACHER_1}'`),
    /INVALID_FULL_NAME/,
  );

  // 5. Слишком большой диапазон дат в get_timesheet (> 400 дней) и длинная причина правки (> 500 симв.) отклоняются
  await assert.rejects(
    as(ADMIN_1, "select * from get_timesheet('2024-01-01', '2026-12-31')"),
    /INVALID_DATE_RANGE/,
  );
  await assert.rejects(
    as(DEV_1, `select * from admin_create_log('${TEACHER_1}', 'check_in', '2026-11-16 08:30', '${"А".repeat(505)}')`),
    /REASON_TOO_LONG/,
  );

  // 6. Криптографические поля WebAuthn вычищаются из телеметрии на сервере
  await as(
    TEACHER_1,
    `select log_telemetry(
      'warn',
      'bio.debug',
      'test',
      'iPhone (iOS)',
      'Safari',
      '/checkin',
      '{"signature":"sig1","attestation_object":"att1","challenge":"ch1","public_key_spki":"pk1","credential_id":"cr1","safe":"ok"}'::jsonb
    )`,
  );
  const tel = await as(DEV_1, "select metadata from app_telemetry_logs where event_name = 'bio.debug'");
  assert.deepEqual(tel.rows[0].metadata, { safe: "ok" });
});

test("распознавание лица: column-level защита descriptor, RLS по школам и запрет обхода register_attendance", async () => {
  const { db, as } = await createDb();
  const vec128 = `ARRAY[${Array.from({ length: 128 }, (_, i) => ((i % 7) * 0.03 + 0.05).toFixed(4)).join(",")}]::double precision[]`;

  await db.exec(`
    insert into public.user_face_profiles (user_id, school_id, descriptor, device_label, registered_by) values
      ('${TEACHER_1}', '${SCHOOL_1}', ${vec128}, 'iPhone (iOS) • Камера', '${TEACHER_1}'),
      ('${TEACHER_OTHER}', '${SCHOOL_2}', ${vec128}, 'Android • Камера', '${TEACHER_OTHER}');
  `);

  // 1. authenticated НЕ может читать столбец descriptor напрямую (column-level security)
  await assert.rejects(
    as(TEACHER_1, "select descriptor from user_face_profiles"),
    /permission denied/,
  );
  await assert.rejects(
    as(ADMIN_1, "select descriptor from user_face_profiles"),
    /permission denied/,
  );

  // 2. Метаданные профиля доступны: учитель видит только себя, завуч — только свою школу
  const t1Face = await as(TEACHER_1, "select user_id, device_label from user_face_profiles");
  assert.equal(t1Face.rows.length, 1);
  assert.equal(t1Face.rows[0].user_id, TEACHER_1);

  const a1Face = await as(ADMIN_1, "select user_id from user_face_profiles");
  assert.equal(a1Face.rows.length, 1);
  assert.equal(a1Face.rows[0].user_id, TEACHER_1);

  // 3. Прямая вставка/удаление запрещены
  await assert.rejects(
    as(TEACHER_1, `delete from user_face_profiles where user_id = '${TEACHER_1}'`),
    /permission denied/,
  );

  // 4. Обход через старый RPC register_attendance блокируется (FACE_PROFILE_BOUND)
  await assert.rejects(
    as(TEACHER_1, "select * from register_attendance('check_in', 55.751244, 37.618423, false)"),
    /FACE_PROFILE_BOUND/,
  );

  // 5. Поля descriptor вычищаются из телеметрии
  await as(
    TEACHER_1,
    `select log_telemetry('info', 'face.debug', 'ok', 'iPhone (iOS)', 'Safari', '/checkin', '{"descriptor":[0.1,0.2],"descriptor_2":[0.3],"ok":true}'::jsonb)`,
  );
  const tel = await as(DEV_1, "select metadata from app_telemetry_logs where event_name = 'face.debug'");
  assert.deepEqual(tel.rows[0].metadata, { ok: true });
});

test("заявки учителей (attendance_requests): RLS, изоляция школ и авто-создание ручной отметки", async () => {
  const { as } = await createDb();

  // 1. Учитель создаёт заявку на ручную отметку и на причину опоздания
  const r1 = await as(
    TEACHER_1,
    "select * from submit_attendance_request('manual_checkin', 'GPS показал 1,2 км', '2026-12-08', '08:05', 'gps_issue', 'Стою у ворот')",
  );
  assert.equal(r1.rows[0].status, "pending");
  const reqId1 = r1.rows[0].id;

  const r2 = await as(
    TEACHER_1,
    "select * from submit_attendance_request('late_reason', 'Транспорт, пробки', '2026-12-08', null, null, 'Пробка на проспекте')",
  );
  const reqId2 = r2.rows[0].id;

  // Учитель другой школы создаёт свою заявку
  const rOther = await as(
    TEACHER_OTHER,
    "select * from submit_attendance_request('absence_notice', 'Отгул', '2026-12-09', null, 'absent', null)",
  );
  const reqOtherId = rOther.rows[0].id;

  // 2. RLS: учитель видит только свои заявки, завуч — только своей школы
  const t1Rows = await as(TEACHER_1, "select id from attendance_requests");
  assert.equal(t1Rows.rows.length, 2);

  const a1Rows = await as(ADMIN_1, "select id from attendance_requests");
  assert.equal(a1Rows.rows.length, 2);

  // 3. Учитель и завуч (только отчёты) не могут рассматривать заявки, а разработчик — чужой школы
  await assert.rejects(
    as(TEACHER_1, `select * from admin_review_request('${reqId1}', 'approved', null)`),
    /FORBIDDEN/,
  );
  await assert.rejects(
    as(ADMIN_1, `select * from admin_review_request('${reqId1}', 'approved', null)`),
    /FORBIDDEN/,
  );
  await assert.rejects(
    as(DEV_1, `select * from admin_review_request('${reqOtherId}', 'approved', null)`),
    /REQUEST_NOT_FOUND/,
  );

  // 4. Одобрение manual_checkin разработчиком автоматически создаёт ручную отметку check_in и запись аудита
  const approved = await as(DEV_1, `select * from admin_review_request('${reqId1}', 'approved', 'Подтверждено')`);
  assert.equal(approved.rows[0].status, "approved");

  const logs = await as(DEV_1, `select event_type, is_manual, edit_reason from attendance_logs where user_id = '${TEACHER_1}'`);
  assert.equal(logs.rows.length, 1);
  assert.equal(logs.rows[0].event_type, "check_in");
  assert.equal(logs.rows[0].is_manual, true);
  assert.match(logs.rows[0].edit_reason, /GPS показал 1,2 км/);

  const hist = await as(DEV_1, "select action from attendance_log_history");
  assert.equal(hist.rows.length, 1);
  assert.equal(hist.rows[0].action, "create");

  // 5. Повторное рассмотрение запрещено
  await assert.rejects(
    as(DEV_1, `select * from admin_review_request('${reqId1}', 'rejected', null)`),
    /ALREADY_REVIEWED/,
  );

  // 6. Отклонение с комментарием сохраняет admin_comment
  const rejected = await as(DEV_1, `select * from admin_review_request('${reqId2}', 'rejected', 'Уточните причину')`);
  assert.equal(rejected.rows[0].status, "rejected");
  assert.equal(rejected.rows[0].admin_comment, "Уточните причину");
});

test("разделение прав: завуч (admin) видит только отчёты, разработчик (developer) имеет полный доступ", async () => {
  const { as } = await createDb();

  // Завуч может читать отчёты get_timesheet и get_presence
  const ts = await as(ADMIN_1, "select * from get_timesheet('2026-12-01', '2026-12-08')");
  assert.ok(Array.isArray(ts.rows));
  const pr = await as(ADMIN_1, "select * from get_presence('2026-12-08')");
  assert.ok(pr.rows.length >= 1);

  // Завуч НЕ может менять настройки школы и НЕ может создавать/править отметки
  const schoolUpd = await as(ADMIN_1, `update schools set name = 'Хак' where id = '${SCHOOL_1}' returning id`);
  assert.equal(schoolUpd.rows.length, 0);
  await assert.rejects(
    as(ADMIN_1, `select * from admin_create_log('${TEACHER_1}', 'check_in', '2026-12-08 08:00', 'Тест')`),
    /FORBIDDEN/,
  );
});

test("филиалы школы (school_branches): RLS, управление только разработчиком и отметка на территории филиала", async () => {
  const { as } = await createDb();

  // Учитель и завуч НЕ могут добавлять филиалы
  await assert.rejects(
    as(TEACHER_1, `insert into school_branches (school_id, name, latitude, longitude, radius_meters) values ('${SCHOOL_1}', 'Филиал 2', 55.8000, 37.7000, 120)`),
    /row-level security/,
  );
  await assert.rejects(
    as(ADMIN_1, `insert into school_branches (school_id, name, latitude, longitude, radius_meters) values ('${SCHOOL_1}', 'Филиал 2', 55.8000, 37.7000, 120)`),
    /row-level security/,
  );

  // Разработчик добавляет филиал в 8 км от основного корпуса
  const br = await as(
    DEV_1,
    `insert into school_branches (school_id, name, address, latitude, longitude, radius_meters)
     values ('${SCHOOL_1}', 'Филиал №2 (Север)', 'ул. Северная, 10', 55.8000, 37.7000, 120)
     returning id, name`,
  );
  const branchId = br.rows[0].id;
  assert.equal(br.rows[0].name, "Филиал №2 (Север)");

  // Учитель своей школы видит филиал, а учитель чужой школы — нет
  const t1Branches = await as(TEACHER_1, "select id from school_branches");
  assert.equal(t1Branches.rows.length, 1);
  const otherBranches = await as(TEACHER_OTHER, "select id from school_branches");
  assert.equal(otherBranches.rows.length, 0);

  // Учитель отмечается на территории филиала — успех и branch_id сохраняется в attendance_logs!
  const log = await as(
    TEACHER_1,
    "select event_type, branch_id from register_attendance('check_in', 55.8002, 37.7002, false)",
  );
  assert.equal(log.rows[0].event_type, "check_in");
  assert.equal(log.rows[0].branch_id, branchId);

  // Вне и основного корпуса, и филиала — OUT_OF_ZONE
  await assert.rejects(
    as(TEACHER_1, "select * from register_attendance('check_out', 55.9000, 37.9000, false)"),
    /OUT_OF_ZONE:\d+/,
  );
});
