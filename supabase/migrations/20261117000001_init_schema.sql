-- =====================================================================
-- «Школьный Табель» (ClassCheck) — схема БД, RLS и серверная логика
-- =====================================================================

create extension if not exists pgcrypto;

-- ---------------------------------------------------------------------
-- 1. Таблицы
-- ---------------------------------------------------------------------

-- Настройки школы и геозоны
create table public.schools (
    id               uuid primary key default gen_random_uuid(),
    name             varchar(255) not null,
    latitude         double precision not null check (latitude between -90 and 90),
    longitude        double precision not null check (longitude between -180 and 180),
    radius_meters    integer not null default 80 check (radius_meters between 50 and 150),
    work_start_time  time not null default '08:30',          -- начало смены (для статуса «Опоздал»)
    timezone         text not null default 'Europe/Moscow',  -- часовой пояс школы (для табеля)
    created_at       timestamptz not null default now()
);

-- Пользователи
create type public.user_role as enum ('teacher', 'admin');

create table public.users (
    id          uuid primary key references auth.users(id) on delete cascade,
    school_id   uuid references public.schools(id),
    full_name   varchar(255) not null,
    email       varchar(255),
    role        public.user_role not null default 'teacher',
    is_active   boolean not null default true,
    created_at  timestamptz not null default now()
);

create index users_school_idx on public.users(school_id);

-- Логи посещаемости
create type public.attendance_type as enum ('check_in', 'check_out');

create table public.attendance_logs (
    id                  uuid primary key default gen_random_uuid(),
    user_id             uuid not null references public.users(id) on delete cascade,
    event_type          public.attendance_type not null,
    server_timestamp    timestamptz not null default now(),   -- время события, формируется ТОЛЬКО сервером
    client_lat          double precision,
    client_lng          double precision,
    distance_to_school  double precision,
    is_manual           boolean not null default false,
    is_annulled         boolean not null default false,       -- аннулированная запись (не удаляется физически)
    edited_by           uuid references public.users(id),
    edit_reason         text,
    edited_at           timestamptz,
    created_at          timestamptz not null default now()
);

create index attendance_logs_user_ts_idx on public.attendance_logs(user_id, server_timestamp desc);
create index attendance_logs_ts_idx on public.attendance_logs(server_timestamp desc);

-- История ручных изменений (аудит)
create table public.attendance_log_history (
    id              uuid primary key default gen_random_uuid(),
    log_id          uuid not null references public.attendance_logs(id) on delete cascade,
    action          text not null check (action in ('create', 'update', 'annul')),
    old_timestamp   timestamptz,
    new_timestamp   timestamptz,
    old_event_type  public.attendance_type,
    new_event_type  public.attendance_type,
    reason          text not null,
    edited_by       uuid not null references public.users(id),
    edited_at       timestamptz not null default now()
);

create index attendance_log_history_log_idx on public.attendance_log_history(log_id, edited_at);

-- ---------------------------------------------------------------------
-- 2. Вспомогательные функции
-- ---------------------------------------------------------------------

create or replace function public.is_admin()
returns boolean
language sql stable security definer set search_path = public
as $$
    select exists (
        select 1 from public.users
        where id = auth.uid() and role = 'admin' and is_active
    );
$$;

create or replace function public.my_school_id()
returns uuid
language sql stable security definer set search_path = public
as $$
    select school_id from public.users where id = auth.uid();
$$;

-- Расстояние между двумя точками (формула гаверсинусов), метры
create or replace function public.distance_meters(
    lat1 double precision, lng1 double precision,
    lat2 double precision, lng2 double precision)
returns double precision
language sql immutable
as $$
    select 2 * 6371000 * asin(sqrt(
        power(sin(radians(lat2 - lat1) / 2), 2) +
        cos(radians(lat1)) * cos(radians(lat2)) * power(sin(radians(lng2 - lng1) / 2), 2)
    ));
$$;

-- ---------------------------------------------------------------------
-- 3. Row Level Security
-- ---------------------------------------------------------------------

alter table public.schools                enable row level security;
alter table public.users                  enable row level security;
alter table public.attendance_logs        enable row level security;
alter table public.attendance_log_history enable row level security;

-- schools
create policy schools_select on public.schools
    for select to authenticated
    using (id = public.my_school_id());

create policy schools_update_admin on public.schools
    for update to authenticated
    using (public.is_admin() and id = public.my_school_id())
    with check (public.is_admin() and id = public.my_school_id());

-- users: учитель видит только себя, завуч — всех сотрудников своей школы
create policy users_select on public.users
    for select to authenticated
    using (id = auth.uid() or (public.is_admin() and school_id = public.my_school_id()));

create policy users_update_admin on public.users
    for update to authenticated
    using (public.is_admin() and school_id = public.my_school_id())
    with check (public.is_admin() and school_id = public.my_school_id());

-- attendance_logs: только чтение; запись — исключительно через RPC-функции
create policy attendance_select on public.attendance_logs
    for select to authenticated
    using (
        user_id = auth.uid()
        or (public.is_admin() and exists (
            select 1 from public.users u
            where u.id = attendance_logs.user_id and u.school_id = public.my_school_id()))
    );

-- history: только завуч своей школы
create policy history_select_admin on public.attendance_log_history
    for select to authenticated
    using (public.is_admin() and exists (
        select 1 from public.attendance_logs l
        join public.users u on u.id = l.user_id
        where l.id = attendance_log_history.log_id and u.school_id = public.my_school_id()));

-- Ограничение колонок, доступных на изменение с клиента
revoke insert, update, delete on public.schools, public.users,
    public.attendance_logs, public.attendance_log_history from anon, authenticated;
grant select on public.schools, public.users,
    public.attendance_logs, public.attendance_log_history to authenticated;
grant update (name, latitude, longitude, radius_meters, work_start_time, timezone)
    on public.schools to authenticated;
grant update (full_name, role, is_active) on public.users to authenticated;

-- Завуч не может деактивировать себя или снять с себя роль администратора
create or replace function public.protect_self_admin()
returns trigger
language plpgsql
as $$
begin
    if new.id = auth.uid() and (new.is_active = false or new.role <> 'admin') and old.role = 'admin' then
        raise exception 'CANNOT_DEMOTE_SELF';
    end if;
    return new;
end;
$$;

create trigger users_protect_self_admin
    before update on public.users
    for each row execute function public.protect_self_admin();

-- ---------------------------------------------------------------------
-- 4. Отметка прихода/ухода (мобильное приложение)
-- ---------------------------------------------------------------------
-- Время берётся с сервера (now()), расстояние перепроверяется на сервере.
-- Коды ошибок (в тексте исключения): USER_INACTIVE, SCHOOL_NOT_SET,
-- MOCK_LOCATION, INVALID_COORDS, OUT_OF_ZONE:<метры>, ALREADY_CHECKED_IN, NOT_CHECKED_IN

create or replace function public.register_attendance(
    p_event_type public.attendance_type,
    p_lat        double precision,
    p_lng        double precision,
    p_is_mocked  boolean default false)
returns public.attendance_logs
language plpgsql security definer set search_path = public
as $$
declare
    v_user     public.users;
    v_school   public.schools;
    v_distance double precision;
    v_last     public.attendance_logs;
    v_log      public.attendance_logs;
begin
    select * into v_user from public.users where id = auth.uid();
    if v_user.id is null or not v_user.is_active then
        raise exception 'USER_INACTIVE';
    end if;

    select * into v_school from public.schools where id = v_user.school_id;
    if v_school.id is null then
        raise exception 'SCHOOL_NOT_SET';
    end if;

    if coalesce(p_is_mocked, false) then
        raise exception 'MOCK_LOCATION';
    end if;

    if p_lat is null or p_lng is null or abs(p_lat) > 90 or abs(p_lng) > 180 then
        raise exception 'INVALID_COORDS';
    end if;

    v_distance := public.distance_meters(p_lat, p_lng, v_school.latitude, v_school.longitude);
    if v_distance > v_school.radius_meters then
        raise exception 'OUT_OF_ZONE:%', round(v_distance);
    end if;

    -- Защита от двойных отметок: события дня должны чередоваться
    perform pg_advisory_xact_lock(hashtext(v_user.id::text));

    select * into v_last
    from public.attendance_logs
    where user_id = v_user.id
      and not is_annulled
      and (server_timestamp at time zone v_school.timezone)::date
          = (now() at time zone v_school.timezone)::date
    order by server_timestamp desc
    limit 1;

    if p_event_type = 'check_in' and v_last.event_type = 'check_in' then
        raise exception 'ALREADY_CHECKED_IN';
    end if;
    if p_event_type = 'check_out' and (v_last.id is null or v_last.event_type = 'check_out') then
        raise exception 'NOT_CHECKED_IN';
    end if;

    insert into public.attendance_logs (user_id, event_type, client_lat, client_lng, distance_to_school, is_manual)
    values (v_user.id, p_event_type, p_lat, p_lng, round(v_distance::numeric, 1), false)
    returning * into v_log;

    return v_log;
end;
$$;

-- ---------------------------------------------------------------------
-- 5. Ручная корректировка (завуч)
-- ---------------------------------------------------------------------
-- p_local_time — время «по часам школы» (без часового пояса),
-- переводится в UTC с учётом schools.timezone.

create or replace function public.admin_assert_access(p_user_id uuid)
returns public.schools
language plpgsql stable security definer set search_path = public
as $$
declare
    v_school public.schools;
begin
    if not public.is_admin() then
        raise exception 'FORBIDDEN';
    end if;
    select s.* into v_school
    from public.users u join public.schools s on s.id = u.school_id
    where u.id = p_user_id and u.school_id = public.my_school_id();
    if v_school.id is null then
        raise exception 'FORBIDDEN';
    end if;
    return v_school;
end;
$$;

create or replace function public.admin_create_log(
    p_user_id    uuid,
    p_event_type public.attendance_type,
    p_local_time timestamp,
    p_reason     text)
returns public.attendance_logs
language plpgsql security definer set search_path = public
as $$
declare
    v_school public.schools;
    v_log    public.attendance_logs;
begin
    v_school := public.admin_assert_access(p_user_id);
    if coalesce(trim(p_reason), '') = '' then
        raise exception 'REASON_REQUIRED';
    end if;

    insert into public.attendance_logs (user_id, event_type, server_timestamp, is_manual, edited_by, edit_reason, edited_at)
    values (p_user_id, p_event_type, p_local_time at time zone v_school.timezone, true, auth.uid(), trim(p_reason), now())
    returning * into v_log;

    insert into public.attendance_log_history (log_id, action, new_timestamp, new_event_type, reason, edited_by)
    values (v_log.id, 'create', v_log.server_timestamp, v_log.event_type, trim(p_reason), auth.uid());

    return v_log;
end;
$$;

create or replace function public.admin_update_log(
    p_log_id     uuid,
    p_local_time timestamp,
    p_reason     text,
    p_event_type public.attendance_type default null)
returns public.attendance_logs
language plpgsql security definer set search_path = public
as $$
declare
    v_old    public.attendance_logs;
    v_school public.schools;
    v_log    public.attendance_logs;
begin
    select * into v_old from public.attendance_logs where id = p_log_id for update;
    if v_old.id is null then
        raise exception 'NOT_FOUND';
    end if;
    v_school := public.admin_assert_access(v_old.user_id);
    if coalesce(trim(p_reason), '') = '' then
        raise exception 'REASON_REQUIRED';
    end if;
    if v_old.is_annulled then
        raise exception 'LOG_ANNULLED';
    end if;

    update public.attendance_logs
    set server_timestamp = p_local_time at time zone v_school.timezone,
        event_type       = coalesce(p_event_type, event_type),
        is_manual        = true,
        edited_by        = auth.uid(),
        edit_reason      = trim(p_reason),
        edited_at        = now()
    where id = p_log_id
    returning * into v_log;

    insert into public.attendance_log_history
        (log_id, action, old_timestamp, new_timestamp, old_event_type, new_event_type, reason, edited_by)
    values (p_log_id, 'update', v_old.server_timestamp, v_log.server_timestamp,
            v_old.event_type, v_log.event_type, trim(p_reason), auth.uid());

    return v_log;
end;
$$;

create or replace function public.admin_annul_log(
    p_log_id uuid,
    p_reason text)
returns public.attendance_logs
language plpgsql security definer set search_path = public
as $$
declare
    v_old public.attendance_logs;
    v_log public.attendance_logs;
begin
    select * into v_old from public.attendance_logs where id = p_log_id for update;
    if v_old.id is null then
        raise exception 'NOT_FOUND';
    end if;
    perform public.admin_assert_access(v_old.user_id);
    if coalesce(trim(p_reason), '') = '' then
        raise exception 'REASON_REQUIRED';
    end if;

    update public.attendance_logs
    set is_annulled = true,
        is_manual   = true,
        edited_by   = auth.uid(),
        edit_reason = trim(p_reason),
        edited_at   = now()
    where id = p_log_id
    returning * into v_log;

    insert into public.attendance_log_history
        (log_id, action, old_timestamp, old_event_type, reason, edited_by)
    values (p_log_id, 'annul', v_old.server_timestamp, v_old.event_type, trim(p_reason), auth.uid());

    return v_log;
end;
$$;

-- ---------------------------------------------------------------------
-- 6. Отчёты
-- ---------------------------------------------------------------------

-- Монитор присутствия на дату (по умолчанию — сегодня по часам школы)
-- status: in_school | late | absent | finished
create or replace function public.get_presence(p_date date default null)
returns table (
    user_id    uuid,
    full_name  varchar,
    role       public.user_role,
    status     text,
    first_in   timestamptz,
    last_out   timestamptz,
    last_event public.attendance_type,
    is_late    boolean
)
language plpgsql stable security definer set search_path = public
as $$
#variable_conflict use_column
declare
    v_school public.schools;
    v_date   date;
begin
    if not public.is_admin() then
        raise exception 'FORBIDDEN';
    end if;
    select * into v_school from public.schools where id = public.my_school_id();
    v_date := coalesce(p_date, (now() at time zone v_school.timezone)::date);

    return query
    with day_logs as (
        select l.user_id, l.event_type, l.server_timestamp
        from public.attendance_logs l
        join public.users u on u.id = l.user_id
        where u.school_id = v_school.id
          and not l.is_annulled
          and (l.server_timestamp at time zone v_school.timezone)::date = v_date
    ),
    agg as (
        select d.user_id,
               min(d.server_timestamp) filter (where d.event_type = 'check_in')  as first_in,
               max(d.server_timestamp) filter (where d.event_type = 'check_out') as last_out,
               (array_agg(d.event_type order by d.server_timestamp desc))[1]    as last_event
        from day_logs d
        group by d.user_id
    )
    select u.id,
           u.full_name,
           u.role,
           case
               when a.last_event is null then 'absent'
               when a.last_event = 'check_out' then 'finished'
               when (a.first_in at time zone v_school.timezone)::time > v_school.work_start_time then 'late'
               else 'in_school'
           end,
           a.first_in,
           a.last_out,
           a.last_event,
           coalesce((a.first_in at time zone v_school.timezone)::time > v_school.work_start_time, false)
    from public.users u
    left join agg a on a.user_id = u.id
    where u.school_id = v_school.id and u.is_active
    order by u.full_name;
end;
$$;

-- Табель за период: по сотруднику и дню — первый приход, последний уход,
-- отработанные минуты (сумма интервалов «приход → уход»).
-- Учитель может получить только свой табель.
create or replace function public.get_timesheet(
    p_from    date,
    p_to      date,
    p_user_id uuid default null)
returns table (
    user_id        uuid,
    full_name      varchar,
    work_date      date,
    first_in       timestamptz,
    last_out       timestamptz,
    worked_minutes integer,
    has_manual     boolean
)
language plpgsql stable security definer set search_path = public
as $$
#variable_conflict use_column
declare
    v_school public.schools;
    v_user   uuid := p_user_id;
begin
    if not public.is_admin() then
        v_user := auth.uid();
    end if;
    select * into v_school from public.schools where id = public.my_school_id();
    if v_school.id is null then
        raise exception 'SCHOOL_NOT_SET';
    end if;

    return query
    with ev as (
        select l.user_id,
               (l.server_timestamp at time zone v_school.timezone)::date as d,
               l.event_type,
               l.server_timestamp as ts,
               l.is_manual,
               lead(l.event_type)       over w as next_type,
               lead(l.server_timestamp) over w as next_ts
        from public.attendance_logs l
        join public.users u on u.id = l.user_id
        where u.school_id = v_school.id
          and not l.is_annulled
          and (v_user is null or l.user_id = v_user)
          and (l.server_timestamp at time zone v_school.timezone)::date between p_from and p_to
        window w as (partition by l.user_id, (l.server_timestamp at time zone v_school.timezone)::date
                     order by l.server_timestamp)
    )
    select ev.user_id,
           u.full_name,
           ev.d,
           min(ev.ts) filter (where ev.event_type = 'check_in'),
           max(ev.ts) filter (where ev.event_type = 'check_out'),
           coalesce(round(sum(extract(epoch from ev.next_ts - ev.ts) / 60)
               filter (where ev.event_type = 'check_in' and ev.next_type = 'check_out')), 0)::integer,
           bool_or(ev.is_manual)
    from ev
    join public.users u on u.id = ev.user_id
    group by ev.user_id, u.full_name, ev.d
    order by u.full_name, ev.d;
end;
$$;

-- Состояние текущего пользователя на сегодня (для мобильного приложения)
create or replace function public.get_my_today()
returns table (
    last_event     public.attendance_type,
    last_timestamp timestamptz,
    first_in       timestamptz
)
language plpgsql stable security definer set search_path = public
as $$
#variable_conflict use_column
declare
    v_tz text;
begin
    select s.timezone into v_tz
    from public.users u join public.schools s on s.id = u.school_id
    where u.id = auth.uid();
    v_tz := coalesce(v_tz, 'UTC');

    return query
    select (array_agg(l.event_type order by l.server_timestamp desc))[1],
           max(l.server_timestamp),
           min(l.server_timestamp) filter (where l.event_type = 'check_in')
    from public.attendance_logs l
    where l.user_id = auth.uid()
      and not l.is_annulled
      and (l.server_timestamp at time zone v_tz)::date = (now() at time zone v_tz)::date;
end;
$$;

-- ---------------------------------------------------------------------
-- 7. Права на функции
-- ---------------------------------------------------------------------

revoke execute on function
    public.register_attendance(public.attendance_type, double precision, double precision, boolean),
    public.admin_assert_access(uuid),
    public.admin_create_log(uuid, public.attendance_type, timestamp, text),
    public.admin_update_log(uuid, timestamp, text, public.attendance_type),
    public.admin_annul_log(uuid, text),
    public.get_presence(date),
    public.get_timesheet(date, date, uuid),
    public.get_my_today(),
    public.is_admin(),
    public.my_school_id()
from public, anon;

grant execute on function
    public.register_attendance(public.attendance_type, double precision, double precision, boolean),
    public.admin_create_log(uuid, public.attendance_type, timestamp, text),
    public.admin_update_log(uuid, timestamp, text, public.attendance_type),
    public.admin_annul_log(uuid, text),
    public.get_presence(date),
    public.get_timesheet(date, date, uuid),
    public.get_my_today(),
    public.is_admin(),
    public.my_school_id()
to authenticated;

-- ---------------------------------------------------------------------
-- 8. Realtime (монитор присутствия)
-- ---------------------------------------------------------------------

alter publication supabase_realtime add table public.attendance_logs;
