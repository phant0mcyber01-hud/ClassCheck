-- Начальные данные: школа и первый завуч.
-- 1. Создайте пользователя в Supabase Dashboard → Authentication → Users (email + пароль).
-- 2. Подставьте ниже его UUID, название и координаты школы, выполните скрипт в SQL Editor.

with school as (
    insert into public.schools (name, latitude, longitude, radius_meters, work_start_time, timezone)
    values ('Школа №1', 55.751244, 37.618423, 80, '08:30', 'Europe/Moscow')
    returning id
)
insert into public.users (id, school_id, full_name, email, role)
select '00000000-0000-0000-0000-000000000000'::uuid,  -- ← UUID пользователя из auth.users
       school.id,
       'Иванова Мария Петровна',
       'zavuch@school.ru',
       'admin'
from school;
