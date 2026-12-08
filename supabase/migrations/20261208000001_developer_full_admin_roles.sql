-- =====================================================================
-- Разделение прав ролей:
-- - developer (Разработчик / Админ): полный доступ (управление школой,
--   геозоной, сотрудниками, ручными отметками, заявками и телеметрией).
-- - admin (Завуч): только просмотр отчётов (get_timesheet, get_presence)
--   и выгрузка табеля без права изменять настройки, штат и отметки.
-- =====================================================================

-- 1. Изменение настроек школы и геозоны — только разработчик
alter policy schools_update_admin on public.schools
    using ((select public.is_developer()) and id = (select public.my_school_id()))
    with check ((select public.is_developer()) and id = (select public.my_school_id()));

-- 2. Изменение профилей сотрудников — только разработчик
alter policy users_update_admin on public.users
    using ((select public.is_developer()) and school_id = (select public.my_school_id()))
    with check ((select public.is_developer()) and school_id = (select public.my_school_id()));

-- 3. Ручное создание / редактирование / аннулирование отметок — только разработчик
create or replace function public.admin_assert_access(p_user_id uuid)
returns public.schools
language plpgsql stable security definer set search_path = public
as $$
declare
    v_school public.schools;
begin
    if not public.is_developer() then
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

-- 4. Рассмотрение заявок учителей (включая авто-создание ручной отметки) — только разработчик
create or replace function public.admin_review_request(
    p_request_id    uuid,
    p_status        text,
    p_admin_comment text default null)
returns public.attendance_requests
language plpgsql security definer set search_path = public
as $$
declare
    v_admin_school uuid;
    v_req          public.attendance_requests;
    v_school       public.schools;
    v_comm         text;
    v_ts           timestamptz;
    v_log          public.attendance_logs;
    v_has_checkin  boolean;
    v_edit_reason  text;
begin
    if not public.is_developer() then
        raise exception 'FORBIDDEN';
    end if;

    if p_status not in ('approved', 'rejected') then
        raise exception 'INVALID_STATUS';
    end if;

    v_admin_school := public.my_school_id();

    select * into v_req
    from public.attendance_requests
    where id = p_request_id
      and school_id = v_admin_school
    for update;

    if v_req.id is null then
        raise exception 'REQUEST_NOT_FOUND';
    end if;

    if v_req.status <> 'pending' then
        raise exception 'ALREADY_REVIEWED';
    end if;

    v_comm := nullif(left(trim(coalesce(p_admin_comment, '')), 500), '');

    update public.attendance_requests
    set status = p_status,
        admin_comment = v_comm,
        reviewed_by = auth.uid(),
        reviewed_at = now()
    where id = v_req.id
    returning * into v_req;

    if p_status = 'approved' and v_req.request_type = 'manual_checkin' then
        select * into v_school from public.schools where id = v_req.school_id;

        select exists (
            select 1
            from public.attendance_logs l
            where l.user_id = v_req.user_id
              and not l.is_annulled
              and l.event_type = 'check_in'
              and (l.server_timestamp at time zone v_school.timezone)::date = v_req.target_date
        ) into v_has_checkin;

        if not v_has_checkin then
            if v_req.target_time is not null then
                v_ts := ((v_req.target_date::text || ' ' || v_req.target_time::text)::timestamp at time zone v_school.timezone);
            else
                v_ts := v_req.created_at;
            end if;

            v_edit_reason := left('Ручная отметка по заявке: ' || v_req.reason, 200);

            insert into public.attendance_logs (
                user_id, event_type, server_timestamp,
                is_manual, edited_by, edit_reason, edited_at
            )
            values (
                v_req.user_id, 'check_in', v_ts,
                true, auth.uid(), v_edit_reason, now()
            )
            returning * into v_log;

            insert into public.attendance_log_history (
                log_id, action, new_timestamp, new_event_type, reason, edited_by
            )
            values (
                v_log.id, 'create', v_log.server_timestamp, 'check_in', v_edit_reason, auth.uid()
            );
        end if;
    end if;

    return v_req;
end;
$$;
