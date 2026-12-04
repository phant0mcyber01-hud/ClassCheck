-- =====================================================================
-- Backend Performance & RLS InitPlan Optimization
-- 1. Wrap auth.uid(), is_admin(), my_school_id() in scalar subqueries
--    inside RLS policies so PostgreSQL evaluates them once per statement.
-- 2. Add composite/partial indexes for active staff & daily attendance.
-- 3. Narrow register_attendance() & get_my_today() to recent 36h window
--    so queries use the partial index instead of full table scans.
-- =====================================================================

-- 1. RLS initPlan optimization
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
                select 1
                from public.users u
                where u.id = attendance_logs.user_id
                  and u.school_id = (select public.my_school_id())
            )
        )
    );

alter policy history_select_admin on public.attendance_log_history
    using (
        (select public.is_admin())
        and exists (
            select 1
            from public.attendance_logs l
            join public.users u on u.id = l.user_id
            where l.id = attendance_log_history.log_id
              and u.school_id = (select public.my_school_id())
        )
    );

-- 2. Composite & partial indexes for hot paths
create index if not exists idx_users_school_active_name
    on public.users (school_id, is_active, full_name);

create index if not exists idx_attendance_logs_active_user_ts
    on public.attendance_logs (user_id, server_timestamp desc)
    where not is_annulled;

-- 3. Indexed 36h bound on daily check-in/out & today status lookup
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

    -- Защита от двойных отметок: события дня должны чередоваться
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
      and l.server_timestamp >= now() - interval '36 hours'
      and (l.server_timestamp at time zone v_tz)::date = (now() at time zone v_tz)::date;
end;
$$;
