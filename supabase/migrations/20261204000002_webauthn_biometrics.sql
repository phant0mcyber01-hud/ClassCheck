-- =====================================================================
-- Серверная привязка устройств и криптографическая проверка WebAuthn
-- 1. public.user_biometrics: хранит публичный ключ (SPKI) и счётчик,
--    никогда не хранит сырые отпечатки или фото лица.
-- 2. public.webauthn_challenges: одноразовые серверные challenge (TTL).
-- 3. public.attendance_logs: пометка biometric_verified и credential_id.
-- 4. public.register_verified_attendance: запись отметки только от
--    service_role после проверки подписи WebAuthn на Edge Function.
-- =====================================================================

create table if not exists public.user_biometrics (
    id              uuid primary key default gen_random_uuid(),
    user_id         uuid not null references public.users(id) on delete cascade,
    school_id       uuid not null references public.schools(id) on delete cascade,
    credential_id   text not null unique,
    public_key_spki text not null,
    public_key_alg  integer not null default -7 check (public_key_alg in (-7, -257)),
    sign_count      bigint not null default 0 check (sign_count >= 0),
    device_label    text not null default 'Устройство',
    rp_id           text not null,
    created_at      timestamptz not null default now(),
    last_used_at    timestamptz
);

create index if not exists idx_user_biometrics_user
    on public.user_biometrics (user_id);

create index if not exists idx_user_biometrics_school
    on public.user_biometrics (school_id, user_id);

alter table public.user_biometrics enable row level security;

revoke all on public.user_biometrics from public, anon, authenticated;
grant select on public.user_biometrics to authenticated;

do $$
begin
    if not exists (
        select 1 from pg_policies
        where schemaname = 'public'
          and tablename = 'user_biometrics'
          and policyname = 'user_biometrics_select'
    ) then
        create policy user_biometrics_select on public.user_biometrics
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

create table if not exists public.webauthn_challenges (
    id          uuid primary key default gen_random_uuid(),
    user_id     uuid not null references public.users(id) on delete cascade,
    purpose     text not null check (purpose in ('register', 'authenticate')),
    challenge   text not null unique,
    rp_id       text not null,
    expires_at  timestamptz not null,
    used_at     timestamptz,
    created_at  timestamptz not null default now()
);

create index if not exists idx_webauthn_challenges_active
    on public.webauthn_challenges (user_id, expires_at desc)
    where used_at is null;

alter table public.webauthn_challenges enable row level security;
revoke all on public.webauthn_challenges from public, anon, authenticated;

alter table public.attendance_logs
    add column if not exists biometric_verified boolean not null default false;

alter table public.attendance_logs
    add column if not exists credential_id text;

create or replace function public.register_verified_attendance(
    p_user_id       uuid,
    p_event_type    public.attendance_type,
    p_lat           double precision,
    p_lng           double precision,
    p_credential_id text)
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
    if p_user_id is null or coalesce(trim(p_credential_id), '') = '' then
        raise exception 'BIOMETRIC_REQUIRED';
    end if;

    select * into v_user from public.users where id = p_user_id;
    if v_user.id is null or not v_user.is_active then
        raise exception 'USER_INACTIVE';
    end if;

    select * into v_school from public.schools where id = v_user.school_id;
    if v_school.id is null then
        raise exception 'SCHOOL_NOT_SET';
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
        user_id, event_type, client_lat, client_lng, distance_to_school,
        is_manual, biometric_verified, credential_id
    )
    values (
        v_user.id,
        p_event_type,
        round(p_lat::numeric, 4)::double precision,
        round(p_lng::numeric, 4)::double precision,
        round(v_distance::numeric, 1),
        false,
        true,
        p_credential_id
    )
    returning * into v_log;

    return v_log;
end;
$$;

revoke execute on function
    public.register_verified_attendance(uuid, public.attendance_type, double precision, double precision, text)
from public, anon, authenticated;

do $$
begin
    if exists (select 1 from pg_roles where rolname = 'service_role') then
        grant execute on function
            public.register_verified_attendance(uuid, public.attendance_type, double precision, double precision, text)
        to service_role;
    end if;
end $$;
