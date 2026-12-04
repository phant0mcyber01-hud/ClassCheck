-- =====================================================================
-- Security Audit Hardening (2026-12-04):
-- 1. Unique index on user_biometrics(user_id) against concurrent multi-device binding (TOCTOU).
-- 2. Explicit restrictive RLS policy on webauthn_challenges (defense-in-depth & lint 0008).
-- 3. Block legacy register_attendance() bypass once a user has a bound WebAuthn device.
-- 4. Validate schools.timezone & schools.name via trigger to prevent invalid-timezone DoS across RPCs.
-- 5. Validate users.full_name length in protect_self_admin().
-- 6. Bound date ranges (<= 400 days) & add index-friendly timestamp predicates in get_timesheet/get_presence,
--    and bound reason lengths (<= 500 chars) in admin audit RPCs.
-- 7. Scrub WebAuthn cryptographic fields & cap array length in sanitize_telemetry_jsonb_depth().
-- =====================================================================

-- 1. Гарантия не более 1 привязанного устройства на сотрудника на уровне БД
create unique index if not exists idx_user_biometrics_unique_user
    on public.user_biometrics (user_id);

-- 2. Явная запрещающая RLS-политика на webauthn_challenges (доступ только у service_role)
do $$
begin
    if not exists (
        select 1 from pg_policies
        where schemaname = 'public'
          and tablename = 'webauthn_challenges'
          and policyname = 'webauthn_challenges_deny_all'
    ) then
        create policy webauthn_challenges_deny_all on public.webauthn_challenges
            as restrictive
            for all to anon, authenticated
            using (false)
            with check (false);
    end if;
end $$;

-- 3. Валидация полей школы (защита от поломки всех RPC невалидным часовым поясом или пустым именем)
create or replace function public.validate_school_fields()
returns trigger
language plpgsql security definer set search_path = public
as $$
declare
    v_probe timestamptz;
begin
    new.name := trim(coalesce(new.name, ''));
    if length(new.name) < 1 or length(new.name) > 255 then
        raise exception 'INVALID_SCHOOL_NAME';
    end if;

    new.timezone := trim(coalesce(new.timezone, ''));
    if new.timezone = '' or new.timezone !~ '^[A-Za-z0-9_+-]+(/[A-Za-z0-9_+-]+)*$' then
        raise exception 'INVALID_TIMEZONE';
    end if;

    begin
        v_probe := now() at time zone new.timezone;
    exception when others then
        raise exception 'INVALID_TIMEZONE';
    end;

    return new;
end;
$$;

revoke execute on function public.validate_school_fields() from public, anon, authenticated;

do $$
begin
    if not exists (
        select 1 from pg_trigger
        where tgname = 'schools_validate_fields'
          and tgrelid = 'public.schools'::regclass
    ) then
        create trigger schools_validate_fields
            before insert or update on public.schools
            for each row execute function public.validate_school_fields();
    end if;
end $$;

-- 4. Валидация ФИО и защита ролей в protect_self_admin()
create or replace function public.protect_self_admin()
returns trigger
language plpgsql security definer set search_path = public
as $$
declare
    v_uid uuid := (select auth.uid());
begin
    new.full_name := trim(coalesce(new.full_name, ''));
    if length(new.full_name) < 1 or length(new.full_name) > 120 then
        raise exception 'INVALID_FULL_NAME';
    end if;

    if v_uid is not null then
        if new.id = v_uid
           and old.role::text in ('admin', 'developer')
           and (new.is_active = false or new.role is distinct from old.role) then
            raise exception 'CANNOT_DEMOTE_SELF';
        end if;

        if new.id = v_uid and new.role is distinct from old.role then
            raise exception 'CANNOT_DEMOTE_SELF';
        end if;

        if (new.role::text = 'developer' or old.role::text = 'developer')
           and not (select public.is_developer()) then
            raise exception 'FORBIDDEN_DEVELOPER_ROLE';
        end if;
    end if;

    return new;
end;
$$;

revoke execute on function public.protect_self_admin() from public, anon, authenticated;

-- 5. Блокировка обхода привязанного WebAuthn-ключа через старый RPC register_attendance()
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

    -- Если к аккаунту уже привязан криптографический ключ WebAuthn, прямой RPC без подписи запрещён
    if exists (select 1 from public.user_biometrics where user_id = v_user.id) then
        raise exception 'BIOMETRIC_DEVICE_BOUND';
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

    if v_school.geofence_polygon is not null and jsonb_array_length(v_school.geofence_polygon) >= 3 then
        v_distance := public.distance_to_polygon_meters(p_lat, p_lng, v_school.geofence_polygon);
        if v_distance > 0 then
            raise exception 'OUT_OF_ZONE:%', round(v_distance);
        end if;
    else
        v_distance := public.distance_meters(p_lat, p_lng, v_school.latitude, v_school.longitude);
        if v_distance > v_school.radius_meters then
            raise exception 'OUT_OF_ZONE:%', round(v_distance);
        end if;
    end if;

    perform pg_advisory_xact_lock(hashtext(v_user.id::text));

    select * into v_last
    from public.attendance_logs
    where user_id = v_user.id
      and not is_annulled
      and server_timestamp >= now() - interval '36 hours'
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

    insert into public.attendance_logs (
        user_id, event_type, client_lat, client_lng, distance_to_school, is_manual
    )
    values (
        v_user.id,
        p_event_type,
        round(p_lat::numeric, 4)::double precision,
        round(p_lng::numeric, 4)::double precision,
        round(v_distance::numeric, 1),
        false
    )
    returning * into v_log;

    return v_log;
end;
$$;

-- 6. Ограничение длины причины правки и проверка входных параметров в админ-RPC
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
    v_reason text := trim(coalesce(p_reason, ''));
begin
    v_school := public.admin_assert_access(p_user_id);
    if p_local_time is null then
        raise exception 'INVALID_TIME';
    end if;
    if v_reason = '' then
        raise exception 'REASON_REQUIRED';
    end if;
    if length(v_reason) > 500 then
        raise exception 'REASON_TOO_LONG';
    end if;

    insert into public.attendance_logs (user_id, event_type, server_timestamp, is_manual, edited_by, edit_reason, edited_at)
    values (p_user_id, p_event_type, p_local_time at time zone v_school.timezone, true, auth.uid(), v_reason, now())
    returning * into v_log;

    insert into public.attendance_log_history (log_id, action, new_timestamp, new_event_type, reason, edited_by)
    values (v_log.id, 'create', v_log.server_timestamp, v_log.event_type, v_reason, auth.uid());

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
    v_reason text := trim(coalesce(p_reason, ''));
begin
    if p_local_time is null then
        raise exception 'INVALID_TIME';
    end if;
    select * into v_old from public.attendance_logs where id = p_log_id for update;
    if v_old.id is null then
        raise exception 'NOT_FOUND';
    end if;
    v_school := public.admin_assert_access(v_old.user_id);
    if v_reason = '' then
        raise exception 'REASON_REQUIRED';
    end if;
    if length(v_reason) > 500 then
        raise exception 'REASON_TOO_LONG';
    end if;
    if v_old.is_annulled then
        raise exception 'LOG_ANNULLED';
    end if;

    update public.attendance_logs
    set server_timestamp = p_local_time at time zone v_school.timezone,
        event_type       = coalesce(p_event_type, event_type),
        is_manual        = true,
        edited_by        = auth.uid(),
        edit_reason      = v_reason,
        edited_at        = now()
    where id = p_log_id
    returning * into v_log;

    insert into public.attendance_log_history
        (log_id, action, old_timestamp, new_timestamp, old_event_type, new_event_type, reason, edited_by)
    values (p_log_id, 'update', v_old.server_timestamp, v_log.server_timestamp,
            v_old.event_type, v_log.event_type, v_reason, auth.uid());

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
    v_old    public.attendance_logs;
    v_log    public.attendance_logs;
    v_reason text := trim(coalesce(p_reason, ''));
begin
    select * into v_old from public.attendance_logs where id = p_log_id for update;
    if v_old.id is null then
        raise exception 'NOT_FOUND';
    end if;
    perform public.admin_assert_access(v_old.user_id);
    if v_reason = '' then
        raise exception 'REASON_REQUIRED';
    end if;
    if length(v_reason) > 500 then
        raise exception 'REASON_TOO_LONG';
    end if;

    update public.attendance_logs
    set is_annulled = true,
        is_manual   = true,
        edited_by   = auth.uid(),
        edit_reason = v_reason,
        edited_at   = now()
    where id = p_log_id
    returning * into v_log;

    insert into public.attendance_log_history
        (log_id, action, old_timestamp, old_event_type, reason, edited_by)
    values (p_log_id, 'annul', v_old.server_timestamp, v_old.event_type, v_reason, auth.uid());

    return v_log;
end;
$$;

-- 7. Защита от DoS по диапазону дат и ускорение по индексу в get_presence / get_timesheet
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
    if v_school.id is null then
        raise exception 'SCHOOL_NOT_SET';
    end if;
    v_date := coalesce(p_date, (now() at time zone v_school.timezone)::date);

    return query
    with day_logs as (
        select l.user_id, l.event_type, l.server_timestamp
        from public.attendance_logs l
        join public.users u on u.id = l.user_id
        where u.school_id = v_school.id
          and not l.is_annulled
          and l.server_timestamp >= (v_date::timestamp - interval '2 days') at time zone 'UTC'
          and l.server_timestamp <  (v_date::timestamp + interval '3 days') at time zone 'UTC'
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
    if p_from is null or p_to is null or p_to < p_from or (p_to - p_from) > 400 then
        raise exception 'INVALID_DATE_RANGE';
    end if;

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
          and l.server_timestamp >= (p_from::timestamp - interval '2 days') at time zone 'UTC'
          and l.server_timestamp <  (p_to::timestamp + interval '3 days') at time zone 'UTC'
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

-- 8. Очистка криптографических полей WebAuthn и лимит элементов массива в телеметрии
create or replace function public.sanitize_telemetry_jsonb_depth(
    p_data  jsonb,
    p_depth integer default 0)
returns jsonb
language plpgsql immutable set search_path = public
as $$
declare
    v_type   text;
    v_key    text;
    v_val    jsonb;
    v_obj    jsonb := '{}'::jsonb;
    v_arr    jsonb := '[]'::jsonb;
    v_elem   jsonb;
    v_forbid constant text[] := array[
        'password', 'passwd', 'secret', 'token',
        'access_token', 'refresh_token', 'apikey', 'authorization',
        'lat', 'lng', 'latitude', 'longitude', 'client_lat', 'client_lng',
        'rawid', 'credential', 'credential_id', 'signature',
        'attestation', 'attestation_object', 'authenticator_data',
        'client_data_json', 'public_key_spki', 'challenge'
    ];
begin
    if p_data is null then
        return null;
    end if;

    if p_depth > 8 then
        return '"[MAX_DEPTH]"'::jsonb;
    end if;

    v_type := jsonb_typeof(p_data);

    if v_type = 'object' then
        for v_key, v_val in select key, value from jsonb_each(p_data) loop
            if lower(v_key) = any(v_forbid) then
                continue;
            end if;
            v_obj := v_obj || jsonb_build_object(
                left(v_key, 80),
                public.sanitize_telemetry_jsonb_depth(v_val, p_depth + 1)
            );
        end loop;
        return v_obj;
    elsif v_type = 'array' then
        for v_elem in select value from jsonb_array_elements(p_data) limit 50 loop
            v_arr := v_arr || jsonb_build_array(
                public.sanitize_telemetry_jsonb_depth(v_elem, p_depth + 1)
            );
        end loop;
        return v_arr;
    elsif v_type = 'string' then
        return to_jsonb(left(public.sanitize_telemetry_text(p_data #>> '{}'), 1000));
    else
        return p_data;
    end if;
end;
$$;
