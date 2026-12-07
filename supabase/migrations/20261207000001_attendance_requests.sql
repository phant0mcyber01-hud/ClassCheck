-- =====================================================================
-- Заявки учителей (ручная отметка, причина опоздания, предупреждение
-- об отсутствии/опоздании) и дополнительные границы смены школы.
-- =====================================================================

-- 1. Дополнительные настройки времени смены (обратно совместимо)
alter table public.schools
    add column if not exists check_in_from time not null default '07:00',
    add column if not exists work_end_time time not null default '14:00';

grant update (check_in_from, work_end_time) on public.schools to authenticated;

-- 2. Таблица заявок учителей
create table if not exists public.attendance_requests (
    id             uuid primary key default gen_random_uuid(),
    user_id        uuid not null references public.users(id) on delete cascade,
    school_id      uuid not null references public.schools(id) on delete cascade,
    request_type   text not null check (request_type in ('manual_checkin', 'late_reason', 'absence_notice')),
    sub_kind       text check (sub_kind is null or sub_kind in ('absent', 'later', 'gps_issue', 'face_issue')),
    target_date    date not null,
    target_time    time,
    reason         text not null check (length(trim(reason)) between 2 and 200),
    comment        text check (comment is null or length(comment) <= 500),
    status         text not null default 'pending' check (status in ('pending', 'approved', 'rejected')),
    admin_comment  text check (admin_comment is null or length(admin_comment) <= 500),
    reviewed_by    uuid references public.users(id) on delete set null,
    reviewed_at    timestamptz,
    created_at     timestamptz not null default now()
);

create index if not exists idx_attendance_requests_school_status
    on public.attendance_requests (school_id, status, created_at desc);

create index if not exists idx_attendance_requests_user_date
    on public.attendance_requests (user_id, target_date desc, created_at desc);

create index if not exists idx_attendance_requests_reviewed_by
    on public.attendance_requests (reviewed_by);

alter table public.attendance_requests enable row level security;

revoke all on public.attendance_requests from public, anon, authenticated;
grant select on public.attendance_requests to authenticated;

do $$
begin
    if not exists (
        select 1 from pg_policies
        where schemaname = 'public'
          and tablename = 'attendance_requests'
          and policyname = 'attendance_requests_select'
    ) then
        create policy attendance_requests_select on public.attendance_requests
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

do $$
begin
    if exists (select 1 from pg_publication where pubname = 'supabase_realtime')
       and not exists (
           select 1
           from pg_publication_tables
           where pubname = 'supabase_realtime'
             and schemaname = 'public'
             and tablename = 'attendance_requests'
       )
    then
        alter publication supabase_realtime add table public.attendance_requests;
    end if;
end $$;

-- 3. RPC отправки заявки учителем
create or replace function public.submit_attendance_request(
    p_request_type text,
    p_reason       text,
    p_target_date  date default null,
    p_target_time  time default null,
    p_sub_kind     text default null,
    p_comment      text default null)
returns public.attendance_requests
language plpgsql security definer set search_path = public
as $$
declare
    v_user   public.users;
    v_school public.schools;
    v_date   date;
    v_reason text;
    v_comm   text;
    v_row    public.attendance_requests;
begin
    select * into v_user from public.users where id = auth.uid();
    if v_user.id is null or not v_user.is_active then
        raise exception 'USER_INACTIVE';
    end if;

    select * into v_school from public.schools where id = v_user.school_id;
    if v_school.id is null then
        raise exception 'SCHOOL_NOT_SET';
    end if;

    if p_request_type not in ('manual_checkin', 'late_reason', 'absence_notice') then
        raise exception 'INVALID_REQUEST_TYPE';
    end if;

    if p_sub_kind is not null and p_sub_kind not in ('absent', 'later', 'gps_issue', 'face_issue') then
        raise exception 'INVALID_SUB_KIND';
    end if;

    v_reason := left(trim(coalesce(p_reason, '')), 200);
    if length(v_reason) < 2 then
        raise exception 'REASON_REQUIRED';
    end if;

    v_comm := nullif(left(trim(coalesce(p_comment, '')), 500), '');
    v_date := coalesce(p_target_date, (now() at time zone v_school.timezone)::date);

    insert into public.attendance_requests (
        user_id, school_id, request_type, sub_kind,
        target_date, target_time, reason, comment
    )
    values (
        v_user.id, v_school.id, p_request_type, p_sub_kind,
        v_date, p_target_time, v_reason, v_comm
    )
    returning * into v_row;

    return v_row;
end;
$$;

-- 4. RPC рассмотрения заявки администратором (завучем)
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
    if not public.is_admin() then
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

    -- При подтверждении ручной отметки создаём запись прихода в табеле, если её ещё нет за этот день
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

revoke execute on function
    public.submit_attendance_request(text, text, date, time, text, text),
    public.admin_review_request(uuid, text, text)
from public, anon;

grant execute on function
    public.submit_attendance_request(text, text, date, time, text, text),
    public.admin_review_request(uuid, text, text)
to authenticated;
