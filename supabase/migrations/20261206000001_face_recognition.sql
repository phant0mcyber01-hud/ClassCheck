-- =====================================================================
-- Распознавание лица по камере (128-мерный вектор лица в БД)
-- 1. public.user_face_profiles: хранит только математический вектор
--    (descriptor, 128 чисел), без доступа к вектору из клиента
--    (column-level GRANT без descriptor).
-- 2. Блокировка обхода через register_attendance() при наличии лица в БД.
-- 3. Очистка полей descriptor из телеметрии.
-- =====================================================================

create table if not exists public.user_face_profiles (
    id             uuid primary key default gen_random_uuid(),
    user_id        uuid not null unique references public.users(id) on delete cascade,
    school_id      uuid not null references public.schools(id) on delete cascade,
    descriptor     double precision[] not null check (array_length(descriptor, 1) = 128),
    device_label   text not null default 'Камера',
    registered_by  uuid references public.users(id) on delete set null,
    created_at     timestamptz not null default now(),
    updated_at     timestamptz not null default now(),
    last_used_at   timestamptz
);

create index if not exists idx_user_face_profiles_school
    on public.user_face_profiles (school_id, user_id);

create index if not exists idx_user_face_profiles_registered_by
    on public.user_face_profiles (registered_by);

alter table public.user_face_profiles enable row level security;

-- Клиенты (anon/authenticated) НИКОГДА не могут читать сам вектор descriptor и не могут писать напрямую.
-- Только service_role (Edge Function face-verify) читает/записывает descriptor и сверяет лицо.
revoke all on public.user_face_profiles from public, anon, authenticated;
grant select (id, user_id, school_id, device_label, registered_by, created_at, updated_at, last_used_at)
    on public.user_face_profiles to authenticated;

do $$
begin
    if not exists (
        select 1 from pg_policies
        where schemaname = 'public'
          and tablename = 'user_face_profiles'
          and policyname = 'user_face_profiles_select'
    ) then
        create policy user_face_profiles_select on public.user_face_profiles
            for select to authenticated
            using (
                user_id = (select auth.uid())
                or (
                    (select public.is_admin())
                    and school_id = (select public.my_school_id())
                )
            );
    end if;
end $$;

-- Запрещаем обход серверной проверки лица через старый RPC register_attendance()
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

    if exists (select 1 from public.user_face_profiles where user_id = v_user.id) then
        raise exception 'FACE_PROFILE_BOUND';
    end if;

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

-- Добавляем поля векторов лица в список очищаемых ключей телеметрии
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
        'client_data_json', 'public_key_spki', 'challenge',
        'descriptor', 'descriptor_2', 'face_descriptor', 'embedding'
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
