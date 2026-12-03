-- =====================================================================
-- Полигональная геозона школы (треугольник / 4-угольник / 5-угольник / N-угольник)
-- С сохранением обратной совместимости с круговой геозоной (radius_meters).
-- =====================================================================

-- 1. Валидация JSONB-полигона: массив из 3..50 точек [lat, lng]
create or replace function public.is_valid_geofence_polygon(p_poly jsonb)
returns boolean
language plpgsql
immutable
set search_path = public
as $$
declare
    v_len integer;
    v_i   integer;
    v_pt  jsonb;
    v_lat double precision;
    v_lng double precision;
begin
    if p_poly is null or jsonb_typeof(p_poly) <> 'array' then
        return false;
    end if;

    v_len := jsonb_array_length(p_poly);
    if v_len < 3 or v_len > 50 then
        return false;
    end if;

    for v_i in 0 .. v_len - 1 loop
        v_pt := p_poly -> v_i;
        if jsonb_typeof(v_pt) <> 'array' or jsonb_array_length(v_pt) <> 2 then
            return false;
        end if;
        if jsonb_typeof(v_pt -> 0) <> 'number' or jsonb_typeof(v_pt -> 1) <> 'number' then
            return false;
        end if;
        v_lat := (v_pt ->> 0)::double precision;
        v_lng := (v_pt ->> 1)::double precision;
        if v_lat is null or v_lng is null or v_lat < -90 or v_lat > 90 or v_lng < -180 or v_lng > 180 then
            return false;
        end if;
    end loop;

    return true;
end;
$$;

alter table public.schools
    add column if not exists geofence_polygon jsonb;

alter table public.schools
    drop constraint if exists schools_geofence_polygon_check;

alter table public.schools
    add constraint schools_geofence_polygon_check
    check (geofence_polygon is null or public.is_valid_geofence_polygon(geofence_polygon));

grant update (geofence_polygon) on public.schools to authenticated;

-- 2. Проверка попадания точки внутрь полигона (алгоритм Ray-Casting)
create or replace function public.point_in_polygon(
    p_lat double precision,
    p_lng double precision,
    p_poly jsonb
)
returns boolean
language plpgsql
immutable
set search_path = public
as $$
declare
    v_len    integer;
    v_i      integer;
    v_j      integer;
    v_lat_i  double precision;
    v_lng_i  double precision;
    v_lat_j  double precision;
    v_lng_j  double precision;
    v_inside boolean := false;
begin
    if p_poly is null or jsonb_typeof(p_poly) <> 'array' then
        return false;
    end if;

    v_len := jsonb_array_length(p_poly);
    if v_len < 3 then
        return false;
    end if;

    v_j := v_len - 1;
    for v_i in 0 .. v_len - 1 loop
        v_lat_i := (p_poly -> v_i ->> 0)::double precision;
        v_lng_i := (p_poly -> v_i ->> 1)::double precision;
        v_lat_j := (p_poly -> v_j ->> 0)::double precision;
        v_lng_j := (p_poly -> v_j ->> 1)::double precision;

        if ((v_lat_i > p_lat) <> (v_lat_j > p_lat))
           and (p_lng < (v_lng_j - v_lng_i) * (p_lat - v_lat_i) / nullif(v_lat_j - v_lat_i, 0.0) + v_lng_i) then
            v_inside := not v_inside;
        end if;

        v_j := v_i;
    end loop;

    return v_inside;
end;
$$;

-- 3. Расстояние до границы полигона в метрах (0, если точка внутри)
create or replace function public.distance_to_polygon_meters(
    p_lat double precision,
    p_lng double precision,
    p_poly jsonb
)
returns double precision
language plpgsql
immutable
set search_path = public
as $$
declare
    v_len        integer;
    v_i          integer;
    v_j          integer;
    v_kx         double precision;
    v_ky         double precision := 110540.0;
    v_ax         double precision;
    v_ay         double precision;
    v_bx         double precision;
    v_by         double precision;
    v_dx         double precision;
    v_dy         double precision;
    v_seg_len_sq double precision;
    v_t          double precision;
    v_px         double precision;
    v_py         double precision;
    v_dist       double precision;
    v_min_dist   double precision := null;
begin
    if p_poly is null or jsonb_typeof(p_poly) <> 'array' then
        return null;
    end if;

    v_len := jsonb_array_length(p_poly);
    if v_len < 3 then
        return null;
    end if;

    if public.point_in_polygon(p_lat, p_lng, p_poly) then
        return 0.0;
    end if;

    v_kx := 111320.0 * cos(radians(p_lat));
    v_j := v_len - 1;

    for v_i in 0 .. v_len - 1 loop
        v_ax := ((p_poly -> v_j ->> 1)::double precision - p_lng) * v_kx;
        v_ay := ((p_poly -> v_j ->> 0)::double precision - p_lat) * v_ky;
        v_bx := ((p_poly -> v_i ->> 1)::double precision - p_lng) * v_kx;
        v_by := ((p_poly -> v_i ->> 0)::double precision - p_lat) * v_ky;

        v_dx := v_bx - v_ax;
        v_dy := v_by - v_ay;
        v_seg_len_sq := v_dx * v_dx + v_dy * v_dy;

        if v_seg_len_sq = 0 then
            v_dist := sqrt(v_ax * v_ax + v_ay * v_ay);
        else
            v_t := greatest(0.0, least(1.0, (-(v_ax * v_dx + v_ay * v_dy)) / v_seg_len_sq));
            v_px := v_ax + v_t * v_dx;
            v_py := v_ay + v_t * v_dy;
            v_dist := sqrt(v_px * v_px + v_py * v_py);
        end if;

        if v_min_dist is null or v_dist < v_min_dist then
            v_min_dist := v_dist;
        end if;

        v_j := v_i;
    end loop;

    return coalesce(v_min_dist, 0.0);
end;
$$;

revoke execute on function
    public.is_valid_geofence_polygon(jsonb),
    public.point_in_polygon(double precision, double precision, jsonb),
    public.distance_to_polygon_meters(double precision, double precision, jsonb)
from public, anon;

grant execute on function
    public.is_valid_geofence_polygon(jsonb),
    public.point_in_polygon(double precision, double precision, jsonb),
    public.distance_to_polygon_meters(double precision, double precision, jsonb)
to authenticated;

-- 4. Обновление register_attendance: поддержка полигона и откат на круг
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
