-- Phase 7: Database dan Security Hardening
-- Jalankan setelah migration Phase 6B bila belum diterapkan.
-- Fokus:
-- 1. Index penting untuk query ujian, monitoring, hasil, dan SEB.
-- 2. Tabel rate-limit server-side untuk login token siswa dan verifikasi kode SEB.
-- 3. RLS baseline: admin boleh akses semua; teacher hanya data ujian miliknya.
--    Flow siswa tetap memakai service role dari server action/route handler.

create extension if not exists pgcrypto;

-- ============================================================
-- Index performa utama
-- ============================================================

create unique index if not exists exams_token_key
  on public.exams (token);

create index if not exists exams_created_by_idx
  on public.exams (created_by, waktu_mulai desc);

create index if not exists exams_schedule_idx
  on public.exams (waktu_mulai, waktu_selesai);

create index if not exists questions_exam_order_idx
  on public.questions (exam_id, order_num);

create index if not exists options_question_id_idx
  on public.options (question_id);

create index if not exists student_sessions_exam_id_idx
  on public.student_sessions (exam_id);

create index if not exists student_sessions_exam_name_class_idx
  on public.student_sessions (exam_id, nama, kelas);

create index if not exists student_sessions_exam_status_idx
  on public.student_sessions (exam_id, status);

create index if not exists student_answers_session_id_idx
  on public.student_answers (session_id);

create unique index if not exists student_answers_session_question_key
  on public.student_answers (session_id, question_id);

create index if not exists student_answers_question_id_idx
  on public.student_answers (question_id);

create index if not exists seb_quit_codes_code_idx
  on public.seb_quit_codes ((upper(code)));

create index if not exists seb_quit_codes_exam_active_idx
  on public.seb_quit_codes (exam_id, is_active, created_at desc)
  where exam_id is not null;

create index if not exists seb_quit_code_usages_code_id_idx
  on public.seb_quit_code_usages (code_id);

create index if not exists seb_quit_code_usages_exam_id_idx
  on public.seb_quit_code_usages (exam_id, used_at desc);

create unique index if not exists seb_quit_code_usages_session_id_key
  on public.seb_quit_code_usages (session_id);

-- ============================================================
-- Tabel throttle server-side
-- ============================================================

create table if not exists public.security_rate_limits (
  id uuid primary key default gen_random_uuid(),
  scope text not null,
  rate_key text not null,
  attempt_count integer not null default 1,
  window_start timestamptz not null default now(),
  blocked_until timestamptz,
  last_attempt_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  constraint security_rate_limits_attempt_count_check check (attempt_count > 0),
  constraint security_rate_limits_scope_key_unique unique (scope, rate_key)
);

create index if not exists security_rate_limits_blocked_until_idx
  on public.security_rate_limits (blocked_until)
  where blocked_until is not null;

create index if not exists security_rate_limits_last_attempt_idx
  on public.security_rate_limits (last_attempt_at);

alter table public.security_rate_limits enable row level security;

drop policy if exists "security_rate_limits_no_client_access" on public.security_rate_limits;
create policy "security_rate_limits_no_client_access"
  on public.security_rate_limits
  for all
  to authenticated, anon
  using (false)
  with check (false);

-- Opsional maintenance berkala:
-- delete from public.security_rate_limits
-- where last_attempt_at < now() - interval '7 days'
--   and (blocked_until is null or blocked_until < now());

-- ============================================================
-- Audit log ringan
-- ============================================================

create table if not exists public.security_audit_events (
  id uuid primary key default gen_random_uuid(),
  event_type text not null,
  actor_user_id uuid references auth.users(id) on delete set null,
  exam_id uuid references public.exams(id) on delete set null,
  session_id uuid references public.student_sessions(id) on delete set null,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index if not exists security_audit_events_type_time_idx
  on public.security_audit_events (event_type, created_at desc);

create index if not exists security_audit_events_exam_time_idx
  on public.security_audit_events (exam_id, created_at desc)
  where exam_id is not null;

create index if not exists security_audit_events_session_time_idx
  on public.security_audit_events (session_id, created_at desc)
  where session_id is not null;

alter table public.security_audit_events enable row level security;

-- ============================================================
-- Helper RLS
-- ============================================================

create or replace function public.current_user_role()
returns text
language sql
stable
security definer
set search_path = public
as $$
  select role::text
  from public.profiles
  where id = auth.uid()
  limit 1
$$;

create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select coalesce(public.current_user_role() = 'admin', false)
$$;

create or replace function public.can_access_exam(target_exam_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.exams e
    where e.id = target_exam_id
      and (
        public.is_admin()
        or e.created_by = auth.uid()
      )
  )
$$;

drop policy if exists "security_audit_events_admin_read" on public.security_audit_events;
create policy "security_audit_events_admin_read"
  on public.security_audit_events
  for select
  to authenticated
  using (public.is_admin());

drop policy if exists "security_audit_events_no_client_write" on public.security_audit_events;
create policy "security_audit_events_no_client_write"
  on public.security_audit_events
  for insert
  to authenticated, anon
  with check (false);

-- ============================================================
-- RLS baseline admin/guru
-- ============================================================

alter table public.exams enable row level security;
alter table public.questions enable row level security;
alter table public.options enable row level security;
alter table public.student_sessions enable row level security;
alter table public.student_answers enable row level security;
alter table public.seb_quit_codes enable row level security;
alter table public.seb_quit_code_usages enable row level security;

drop policy if exists "exams_admin_all_teacher_own" on public.exams;
create policy "exams_admin_all_teacher_own"
  on public.exams
  for all
  to authenticated
  using (public.is_admin() or created_by = auth.uid())
  with check (public.is_admin() or created_by = auth.uid());

drop policy if exists "questions_admin_all_teacher_own_exam" on public.questions;
create policy "questions_admin_all_teacher_own_exam"
  on public.questions
  for all
  to authenticated
  using (public.can_access_exam(exam_id))
  with check (public.can_access_exam(exam_id));

drop policy if exists "options_admin_all_teacher_own_exam" on public.options;
create policy "options_admin_all_teacher_own_exam"
  on public.options
  for all
  to authenticated
  using (
    exists (
      select 1
      from public.questions q
      where q.id = question_id
        and public.can_access_exam(q.exam_id)
    )
  )
  with check (
    exists (
      select 1
      from public.questions q
      where q.id = question_id
        and public.can_access_exam(q.exam_id)
    )
  );

drop policy if exists "student_sessions_admin_all_teacher_own_exam" on public.student_sessions;
create policy "student_sessions_admin_all_teacher_own_exam"
  on public.student_sessions
  for all
  to authenticated
  using (public.can_access_exam(exam_id))
  with check (public.can_access_exam(exam_id));

drop policy if exists "student_answers_admin_all_teacher_own_exam" on public.student_answers;
create policy "student_answers_admin_all_teacher_own_exam"
  on public.student_answers
  for all
  to authenticated
  using (
    exists (
      select 1
      from public.student_sessions s
      where s.id = session_id
        and public.can_access_exam(s.exam_id)
    )
  )
  with check (
    exists (
      select 1
      from public.student_sessions s
      where s.id = session_id
        and public.can_access_exam(s.exam_id)
    )
  );

drop policy if exists "seb_quit_codes_admin_all_teacher_own_exam" on public.seb_quit_codes;
create policy "seb_quit_codes_admin_all_teacher_own_exam"
  on public.seb_quit_codes
  for all
  to authenticated
  using (exam_id is not null and public.can_access_exam(exam_id))
  with check (exam_id is not null and public.can_access_exam(exam_id));

drop policy if exists "seb_quit_code_usages_admin_all_teacher_own_exam" on public.seb_quit_code_usages;
create policy "seb_quit_code_usages_admin_all_teacher_own_exam"
  on public.seb_quit_code_usages
  for select
  to authenticated
  using (public.can_access_exam(exam_id));
