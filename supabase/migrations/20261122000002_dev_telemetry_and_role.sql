-- =====================================================================
-- Роль разработчика (developer) и журнал телеметрии / багов (app_telemetry_logs)
-- =====================================================================

-- 1. Добавляем роль 'developer' в enum user_role
alter type public.user_role add value if not exists 'developer';

-- 2. Обновляем функции проверки прав
-- Используем сравнение ::text, чтобы миграция безопасно выполнялась в одной транзакции с ADD VALUE
create or replace function public.is_admin()
returns boolean
language sql stable security definer set search_path = public
as $$
    select exists (
        select 1 from public.users
        where id = auth.uid()
          and role::text in ('admin', 'developer')
          and is_active
    );
$$;

create or replace function public.is_developer()
returns boolean
language sql stable security definer set search_path = public
as $$
    select exists (
        select 1 from public.users
        where id = auth.uid()
          and role::text = 'developer'
          and is_active
    );
$$;

-- Ни администратор, ни разработчик не могут случайно деактивировать себя или понизить до учителя
create or replace function public.protect_self_admin()
returns trigger
language plpgsql
as $$
begin
    if new.id = auth.uid()
       and old.role::text in ('admin', 'developer')
       and (new.is_active = false or new.role::text = 'teacher') then
        raise exception 'CANNOT_DEMOTE_SELF';
    end if;
    return new;
end;
$$;

-- 3. Таблица логов действий, входов и багов приложения
create table if not exists public.app_telemetry_logs (
    id          uuid primary key default gen_random_uuid(),
    user_id     uuid references public.users(id) on delete set null,
    school_id   uuid references public.schools(id) on delete set null,
    user_name   text,
    user_email  text,
    user_role   text,
    level       text not null check (level in ('info', 'action', 'warn', 'error')),
    event_name  text not null,
    message     text,
    platform    text,
    device_info text,
    route       text,
    metadata    jsonb not null default '{}'::jsonb,
    created_at  timestamptz not null default now()
);

create index if not exists app_telemetry_created_idx on public.app_telemetry_logs(created_at desc);
create index if not exists app_telemetry_level_idx on public.app_telemetry_logs(level, created_at desc);
create index if not exists app_telemetry_user_idx on public.app_telemetry_logs(user_id, created_at desc);

alter table public.app_telemetry_logs enable row level security;

create policy telemetry_select_dev on public.app_telemetry_logs
    for select to authenticated
    using (public.is_developer());

create policy telemetry_delete_dev on public.app_telemetry_logs
    for delete to authenticated
    using (public.is_developer());

revoke insert, update, delete on public.app_telemetry_logs from public, anon, authenticated;
grant select, delete on public.app_telemetry_logs to authenticated;

-- 4. Серверная RPC-функция для записи телеметрии от любого вошедшего пользователя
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
        left(p_message, 2000),
        left(p_platform, 80),
        left(p_device_info, 300),
        left(p_route, 200),
        coalesce(p_metadata, '{}'::jsonb)
    )
    returning id into v_id;

    return v_id;
end;
$$;

revoke execute on function
    public.is_developer(),
    public.log_telemetry(text, text, text, text, text, text, jsonb)
from public, anon;

grant execute on function
    public.is_developer(),
    public.log_telemetry(text, text, text, text, text, text, jsonb)
to authenticated;

-- 5. Realtime для живой консоли разработчика
alter publication supabase_realtime add table public.app_telemetry_logs;
