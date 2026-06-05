-- ============================================================
-- Super Admin Dashboard — agregasi metrik (anti N+1)
-- Aman dijalankan berulang (idempotent: create or replace).
-- SECURITY DEFINER + grant khusus service_role → hanya dipanggil
-- lewat server action super admin (service client). Tidak diekspos
-- ke anon/authenticated.
-- ============================================================

-- 1) Metrik per institusi dalam SATU round-trip (ganti loop N+1).
create or replace function public.platform_metrics()
returns table (
  institution_id uuid,
  teacher_count bigint,
  pending_teacher_count bigint,
  exam_count bigint,
  session_total bigint,
  session_active bigint,
  session_week bigint
)
language sql
stable
security definer
set search_path = public
as $$
  with t as (
    select institution_id,
      count(*) filter (where role = 'teacher') as teacher_count,
      count(*) filter (where role = 'teacher' and status = 'pending') as pending_teacher_count
    from public.profiles
    where institution_id is not null
    group by institution_id
  ),
  e as (
    select institution_id, count(*) as exam_count
    from public.exams
    where institution_id is not null
    group by institution_id
  ),
  s as (
    select institution_id,
      count(*) as session_total,
      count(*) filter (where status in ('login', 'in_progress')) as session_active,
      count(*) filter (where waktu_login >= now() - interval '7 days') as session_week
    from public.student_sessions
    where institution_id is not null
    group by institution_id
  )
  select
    i.id as institution_id,
    coalesce(t.teacher_count, 0),
    coalesce(t.pending_teacher_count, 0),
    coalesce(e.exam_count, 0),
    coalesce(s.session_total, 0),
    coalesce(s.session_active, 0),
    coalesce(s.session_week, 0)
  from public.institutions i
  left join t on t.institution_id = i.id
  left join e on e.institution_id = i.id
  left join s on s.institution_id = i.id;
$$;

revoke all on function public.platform_metrics() from public, anon, authenticated;
grant execute on function public.platform_metrics() to service_role;

-- 2) Tren sesi mingguan (untuk grafik). Bucket per minggu (Senin).
create or replace function public.platform_session_trend(weeks int default 8)
returns table (week_start date, session_count bigint)
language sql
stable
security definer
set search_path = public
as $$
  select
    date_trunc('week', waktu_login)::date as week_start,
    count(*) as session_count
  from public.student_sessions
  where waktu_login >= date_trunc('week', now()) - ((greatest(weeks, 1) - 1) || ' weeks')::interval
  group by 1
  order by 1;
$$;

revoke all on function public.platform_session_trend(int) from public, anon, authenticated;
grant execute on function public.platform_session_trend(int) to service_role;
