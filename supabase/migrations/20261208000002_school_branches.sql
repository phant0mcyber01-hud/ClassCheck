-- =====================================================================
-- Филиалы школы (мультифилиальная геозона):
-- 1. Таблица public.school_branches с RLS (чтение всей школе,
--    управление — только developer).
-- 2. Привязка attendance_logs.branch_id (null = основной корпус).
-- 3. Серверная проверка геозоны по основному корпусу и всем активным
--    филиалам в register_attendance() и register_verified_attendance().
-- =====================================================================

create table if not exists public.school_branches (
    id               uuid primary key default gen_random_uuid(),
    school_id        uuid not null references public.schools(id) on delete cascade,
    name             varchar(255) not null check (length(trim(name)) between 1 and 255),
    address          text check (address is null or length(address) <= 300),
    latitude         double precision not null check (latitude between -90 and 90),
    longitude        double precision not null check (longitude between -180 and 180),
    radius_meters    integer not null default 100 check (radius_meters between 50 and 400),
    geofence_polygon jsonb check (geofence_polygon is null or public.is_valid_geofence_polygon(geofence_polygon)),
    is_active        boolean not null default true,
    created_at       timestamptz not null default now()
);

create index if not exists idx_school_branches_school_active
    on public.school_branches (school_id, is_active, created_at);

alter table public.attendance_logs
    add column if not exists branch_id uuid references public.school_branches(id) on delete set null;

create index if not exists idx_attendance_logs_branch
    on public.attendance_logs (branch_id);

alter table public.school_branches enable row level security;

revoke all on public.school_branches from public, anon, authenticated;
grant select, insert, update, delete on public.school_branches to authenticated;

do $$
begin
    if not exists (
        select 1 from pg_policies
        where schemaname = 'public' and tablename = 'school_branches' and policyname = 'school_branches_select'
    ) then
        create policy school_branches_select on public.school_branches
            for select to authenticated
            using (school_id = (select public.my_school_id()));
    end if;

    if not exists (
        select 1 from pg_policies
        where schemaname = 'public' and tablename = 'school_branches' and policyname = 'school_branches_insert_dev'
    ) then
        create policy school_branches_insert_dev on public.school_branches
            for insert to authenticated
            with check (
                (select public.is_developer())
                and school_id = (select public.my_school_id())
            );
    end if;

    if not exists (
        select 1 from pg_policies
        where schemaname = 'public' and tablename = 'school_branches' and policyname = 'school_branches_update_dev'
    ) then
        create policy school_branches_update_dev on public.school_branches
            for update to authenticated
            using (
                (select public.is_developer())
                and school_id = (select public.my_school_id())
            )
            with check (
                (select public.is_developer())
                and school_id = (select public.my_school_id())
            );
    end if;

    if not exists (
        select 1 from pg_policies
        where schemaname = 'public' and tablename = 'school_branches' and policyname = 'school_branches_delete_dev'
    ) then
        create policy school_branches_delete_dev on public.school_branches
            for delete to authenticated
            using (
                (select public.is_developer())
                and school_id = (select public.my_school_id())
            );
    end if;
end $$;

-- Внутренняя функция проверки геозоны по основному корпусу и всем активным филиалам
create or replace function public.evaluate_school_geofence(
    p_school_id uuid,
    p_lat       double precision,
    p_lng       double precision,
    out in_zone boolean,
    out distance_meters double precision,
    out branch_id uuid)
language plpgsql stable set search_path = public
as $$
declare
    v_school     public.schools;
    v_branch     public.school_branches;
    v_dist       double precision;
    v_in         boolean;
    v_best_dist  double precision := null;
    v_best_bid   uuid := null;
begin
    in_zone := false;
    distance_meters := null;
    branch_id := null;

    select * into v_school from public.schools where id = p_school_id;
    if v_school.id is null then
        return;
    end if;

    -- 1. Проверка основного корпуса
    if v_school.geofence_polygon is not null and jsonb_array_length(v_school.geofence_polygon) >= 3 then
        v_dist := public.distance_to_polygon_meters(p_lat, p_lng, v_school.geofence_polygon);
        v_in := v_dist <= 0;
    else
        v_dist := public.distance_meters(p_lat, p_lng, v_school.latitude, v_school.longitude);
        v_in := v_dist <= v_school.radius_meters;
    end if;

    if v_in then
        in_zone := true;
        distance_meters := v_dist;
        branch_id := null;
        return;
    end if;

    v_best_dist := v_dist;
    v_best_bid := null;

    -- 2. Проверка всех активных филиалов школы
    for v_branch in
        select * from public.school_branches
        where school_id = p_school_id and is_active
        order by created_at
    loop
        if v_branch.geofence_polygon is not null and jsonb_array_length(v_branch.geofence_polygon) >= 3 then
            v_dist := public.distance_to_polygon_meters(p_lat, p_lng, v_branch.geofence_polygon);
            v_in := v_dist <= 0;
        else
            v_dist := public.distance_meters(p_lat, p_lng, v_branch.latitude, v_branch.longitude);
            v_in := v_dist <= v_branch.radius_meters;
        end if;

        if v_in then
            in_zone := true;
            distance_meters := v_dist;
            branch_id := v_branch.id;
            return;
        end if;

        if v_best_dist is null or v_dist < v_best_dist then
            v_best_dist := v_dist;
            v_best_bid := v_branch.id;
        end if;
    end loop;

    in_zone := false;
    distance_meters := coalesce(v_best_dist, 0);
    branch_id := v_best_bid;
end;
$$;

revoke execute on function
    public.evaluate_school_geofence(uuid, double precision, double precision)
from public, anon, authenticated;

-- Обновляем register_attendance с поддержкой филиалов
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
    v_in_zone  boolean;
    v_distance double precision;
    v_branch   uuid;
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

    select g.in_zone, g.distance_meters, g.branch_id
    into v_in_zone, v_distance, v_branch
    from public.evaluate_school_geofence(v_school.id, p_lat, p_lng) as g;

    if not coalesce(v_in_zone, false) then
        raise exception 'OUT_OF_ZONE:%', round(coalesce(v_distance, 0));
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
        user_id, event_type, client_lat, client_lng, distance_to_school, branch_id, is_manual
    )
    values (
        v_user.id,
        p_event_type,
        round(p_lat::numeric, 4)::double precision,
        round(p_lng::numeric, 4)::double precision,
        round(v_distance::numeric, 1),
        v_branch,
        false
    )
    returning * into v_log;

    return v_log;
end;
$$;

-- Обновляем register_verified_attendance (вызывается из Edge Function face-verify) с поддержкой филиалов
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
    v_in_zone  boolean;
    v_distance double precision;
    v_branch   uuid;
    v_last     public.attendance_logs;
    v_log      public.attendance_logs;
begin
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

    select g.in_zone, g.distance_meters, g.branch_id
    into v_in_zone, v_distance, v_branch
    from public.evaluate_school_geofence(v_school.id, p_lat, p_lng) as g;

    if not coalesce(v_in_zone, false) then
        raise exception 'OUT_OF_ZONE:%', round(coalesce(v_distance, 0));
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
        user_id, event_type, client_lat, client_lng, distance_to_school, branch_id,
        is_manual, biometric_verified, credential_id
    )
    values (
        v_user.id,
        p_event_type,
        round(p_lat::numeric, 4)::double precision,
        round(p_lng::numeric, 4)::double precision,
        round(v_distance::numeric, 1),
        v_branch,
        false,
        true,
        p_credential_id
    )
    returning * into v_log;

    return v_log;
end;
$$;
