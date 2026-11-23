-- =====================================================================
-- Security hardening, PII sanitization, privilege-escalation protection,
-- and Supabase Advisor fixes (search_path, RLS initplan, FK indexes).
-- =====================================================================

-- 1. Fix mutable search_path on distance_meters
create or replace function public.distance_meters(
    lat1 double precision, lng1 double precision,
    lat2 double precision, lng2 double precision)
returns double precision
language sql immutable set search_path = public
as $$
    select 2 * 6371000 * asin(sqrt(
        power(sin(radians(lat2 - lat1) / 2), 2) +
        cos(radians(lat1)) * cos(radians(lat2)) * power(sin(radians(lng2 - lng1) / 2), 2)
    ));
$$;

-- 2. Harden protect_self_admin(): prevent self-demotion, self-role-change,
--    and non-developer modification/escalation of developer accounts.
create or replace function public.protect_self_admin()
returns trigger
language plpgsql security definer set search_path = public
as $$
declare
    v_uid uuid := (select auth.uid());
begin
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

-- 3. Restrict internal SECURITY DEFINER helper
revoke execute on function public.admin_assert_access(uuid) from public, anon, authenticated;

-- 4. Fix auth_rls_initplan warnings and enforce school isolation on telemetry
alter policy schools_select on public.schools
    using (id = (select public.my_school_id()));

alter policy schools_update_admin on public.schools
    using ((select public.is_admin()) and id = (select public.my_school_id()))
    with check ((select public.is_admin()) and id = (select public.my_school_id()));

alter policy users_select on public.users
    using (
        id = (select auth.uid())
        or ((select public.is_admin()) and school_id = (select public.my_school_id()))
    );

alter policy users_update_admin on public.users
    using ((select public.is_admin()) and school_id = (select public.my_school_id()))
    with check ((select public.is_admin()) and school_id = (select public.my_school_id()));

alter policy attendance_select on public.attendance_logs
    using (
        user_id = (select auth.uid())
        or (
            (select public.is_admin())
            and exists (
                select 1 from public.users u
                where u.id = attendance_logs.user_id
                  and u.school_id = (select public.my_school_id())
            )
        )
    );

alter policy history_select_admin on public.attendance_log_history
    using (
        (select public.is_admin())
        and exists (
            select 1 from public.attendance_logs l
            join public.users u on u.id = l.user_id
            where l.id = attendance_log_history.log_id
              and u.school_id = (select public.my_school_id())
        )
    );

alter policy telemetry_select_dev on public.app_telemetry_logs
    using (
        (select public.is_developer())
        and (school_id = (select public.my_school_id()) or school_id is null)
    );

alter policy telemetry_delete_dev on public.app_telemetry_logs
    using (
        (select public.is_developer())
        and (school_id = (select public.my_school_id()) or school_id is null)
    );

-- 5. Add missing covering indexes for foreign keys (unindexed_foreign_keys)
create index if not exists app_telemetry_school_idx on public.app_telemetry_logs(school_id);
create index if not exists attendance_logs_editor_idx on public.attendance_logs(edited_by);
create index if not exists attendance_log_history_editor_idx on public.attendance_log_history(edited_by);

-- 6. Server-side PII & secret sanitization helpers for telemetry
create or replace function public.sanitize_telemetry_text(p_text text)
returns text
language sql immutable strict set search_path = public
as $$
    select regexp_replace(
        regexp_replace(
            p_text,
            'eyJ[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+',
            '[JWT_REDACTED]',
            'g'
        ),
        '(password|passwd|secret|token|apikey|access_token|refresh_token|authorization)\s*[:=]\s*[^\s,;''"&]+',
        '\1=[REDACTED]',
        'gi'
    );
$$;

create or replace function public.sanitize_telemetry_jsonb(p_data jsonb)
returns jsonb
language sql immutable set search_path = public
as $$
    select coalesce(p_data, '{}'::jsonb)
        - array[
            'password', 'passwd', 'secret', 'token',
            'access_token', 'refresh_token', 'apikey', 'authorization',
            'lat', 'lng', 'latitude', 'longitude', 'client_lat', 'client_lng',
            'rawId', 'credential'
        ];
$$;

revoke execute on function
    public.sanitize_telemetry_text(text),
    public.sanitize_telemetry_jsonb(jsonb)
from public, anon;

grant execute on function
    public.sanitize_telemetry_text(text),
    public.sanitize_telemetry_jsonb(jsonb)
to authenticated;

-- 7. Update log_telemetry to scrub secrets & sensitive fields server-side
create or replace function public.log_telemetry(
    p_level       text,
    p_event_name  text,
    p_message     text default null,
    p_platform    text default null,
    p_device_info text default null,
    p_route       text default null,
    p_metadata    jsonb default '{}'::jsonb)
returns uuid
language plpgsql security definer set search_path = public
as $$
declare
    v_user public.users;
    v_id   uuid;
    v_lvl  text := case when p_level in ('info', 'action', 'warn', 'error') then p_level else 'info' end;
begin
    if auth.uid() is null then
        raise exception 'UNAUTHORIZED';
    end if;

    select * into v_user from public.users where id = auth.uid();

    insert into public.app_telemetry_logs (
        user_id, school_id, user_name, user_email, user_role,
        level, event_name, message, platform, device_info, route, metadata
    )
    values (
        v_user.id,
        v_user.school_id,
        coalesce(v_user.full_name, 'Неизвестный пользователь'),
        v_user.email,
        v_user.role::text,
        v_lvl,
        left(coalesce(nullif(trim(p_event_name), ''), 'event'), 120),
        left(public.sanitize_telemetry_text(p_message), 2000),
        left(p_platform, 80),
        left(p_device_info, 300),
        left(public.sanitize_telemetry_text(p_route), 200),
        public.sanitize_telemetry_jsonb(p_metadata)
    )
    returning id into v_id;

    return v_id;
end;
$$;

-- 8. Coarsen stored GPS coordinates to 4 decimal places (~11m) while preserving
--    full-precision geofence verification and calculated distance_to_school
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
