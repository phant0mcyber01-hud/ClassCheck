-- =====================================================================
-- Security & PII review fixes:
-- 1. Revoke direct EXECUTE on trigger function protect_self_admin()
-- 2. Recursive JSONB + string sanitization in sanitize_telemetry_jsonb()
-- 3. Narrow school_id IS NULL telemetry RLS policy to own logs only
-- 4. Block inactive users from writing telemetry in log_telemetry()
-- =====================================================================

-- 1. Revoke EXECUTE on trigger function protect_self_admin() (lint 0028/0029)
revoke execute on function public.protect_self_admin() from public, anon, authenticated;

-- 2. Recursive JSONB & nested string sanitization for telemetry metadata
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
        'rawid', 'credential'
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
                v_key,
                public.sanitize_telemetry_jsonb_depth(v_val, p_depth + 1)
            );
        end loop;
        return v_obj;
    elsif v_type = 'array' then
        for v_elem in select value from jsonb_array_elements(p_data) loop
            v_arr := v_arr || jsonb_build_array(
                public.sanitize_telemetry_jsonb_depth(v_elem, p_depth + 1)
            );
        end loop;
        return v_arr;
    elsif v_type = 'string' then
        return to_jsonb(public.sanitize_telemetry_text(p_data #>> '{}'));
    else
        return p_data;
    end if;
end;
$$;

create or replace function public.sanitize_telemetry_jsonb(p_data jsonb)
returns jsonb
language sql immutable set search_path = public
as $$
    select coalesce(public.sanitize_telemetry_jsonb_depth(coalesce(p_data, '{}'::jsonb), 0), '{}'::jsonb);
$$;

revoke execute on function
    public.sanitize_telemetry_jsonb_depth(jsonb, integer)
from public, anon;

grant execute on function
    public.sanitize_telemetry_jsonb_depth(jsonb, integer)
to authenticated;

-- 3. Narrow telemetry RLS policies so school_id IS NULL rows are only visible to their author
alter policy telemetry_select_dev on public.app_telemetry_logs
    using (
        (select public.is_developer())
        and (
            school_id = (select public.my_school_id())
            or (school_id is null and user_id = (select auth.uid()))
        )
    );

alter policy telemetry_delete_dev on public.app_telemetry_logs
    using (
        (select public.is_developer())
        and (
            school_id = (select public.my_school_id())
            or (school_id is null and user_id = (select auth.uid()))
        )
    );

-- 4. Prevent deactivated users from inserting telemetry rows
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
    if v_user.id is null or not v_user.is_active then
        raise exception 'USER_INACTIVE';
    end if;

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
