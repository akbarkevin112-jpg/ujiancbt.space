-- Teacher Registration Phase 1: Profiles status + RLS hardening
-- Jalankan setelah phase7_security_hardening.sql.
--
-- Tujuan:
-- - Menyiapkan approval flow guru.
-- - User admin/guru lama tetap aktif.
-- - Teacher pending/rejected/suspended tidak bisa mengakses data operasional.

-- ============================================================
-- Profile approval metadata
-- ============================================================

alter table public.profiles
  add column if not exists status text not null default 'active',
  add column if not exists phone text,
  add column if not exists institution text,
  add column if not exists subject text,
  add column if not exists approved_by uuid references auth.users(id) on delete set null,
  add column if not exists approved_at timestamptz,
  add column if not exists rejected_at timestamptz,
  add column if not exists suspended_at timestamptz;

update public.profiles
set status = 'active'
where status is null;

do $$
begin
  if not exists (
    select 1
    from pg_constraint
    where conname = 'profiles_status_check'
      and conrelid = 'public.profiles'::regclass
  ) then
    alter table public.profiles
      add constraint profiles_status_check
      check (status in ('pending', 'active', 'rejected', 'suspended'));
  end if;
end $$;

create index if not exists profiles_role_status_idx
  on public.profiles (role, status, created_at desc);

create index if not exists profiles_status_created_idx
  on public.profiles (status, created_at desc);

-- ============================================================
-- RLS-safe helper functions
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

create or replace function public.current_user_status()
returns text
language sql
stable
security definer
set search_path = public
as $$
  select status::text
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
  select exists (
    select 1
    from public.profiles
    where id = auth.uid()
      and role = 'admin'
      and status = 'active'
  )
$$;

create or replace function public.is_active_teacher()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.profiles
    where id = auth.uid()
      and role = 'teacher'
      and status = 'active'
  )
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
        or (
          public.is_active_teacher()
          and e.created_by = auth.uid()
        )
      )
  )
$$;

-- ============================================================
-- Profiles RLS
-- ============================================================

alter table public.profiles enable row level security;

drop policy if exists "profiles_select_self_or_admin" on public.profiles;
create policy "profiles_select_self_or_admin"
  on public.profiles
  for select
  to authenticated
  using (id = auth.uid() or public.is_admin());

drop policy if exists "profiles_admin_update" on public.profiles;
create policy "profiles_admin_update"
  on public.profiles
  for update
  to authenticated
  using (public.is_admin())
  with check (public.is_admin());

drop policy if exists "profiles_no_client_insert" on public.profiles;
create policy "profiles_no_client_insert"
  on public.profiles
  for insert
  to authenticated, anon
  with check (false);

drop policy if exists "profiles_admin_delete" on public.profiles;
create policy "profiles_admin_delete"
  on public.profiles
  for delete
  to authenticated
  using (public.is_admin());

-- ============================================================
-- Re-apply operational policies with active-status helpers
-- ============================================================

drop policy if exists "security_audit_events_admin_read" on public.security_audit_events;
create policy "security_audit_events_admin_read"
  on public.security_audit_events
  for select
  to authenticated
  using (public.is_admin());

drop policy if exists "exams_admin_all_teacher_own" on public.exams;
create policy "exams_admin_all_teacher_own"
  on public.exams
  for all
  to authenticated
  using (
    public.is_admin()
    or (
      public.is_active_teacher()
      and created_by = auth.uid()
    )
  )
  with check (
    public.is_admin()
    or (
      public.is_active_teacher()
      and created_by = auth.uid()
    )
  );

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
