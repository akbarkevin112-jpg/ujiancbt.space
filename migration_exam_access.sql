-- ============================================================
-- Bagikan akses REKAP ujian: admin / pembuat ujian memberi guru lain
-- akses untuk melihat & mengelola rekap (lihat, ekspor, monitor, nilai essay)
-- TANPA bisa mengubah/menghapus ujian/soal.
-- IDEMPOTEN — aman dijalankan ulang. Jalankan di Supabase -> SQL Editor.
-- ============================================================

create extension if not exists pgcrypto;

-- 1) Tabel grant ----------------------------------------------------------
create table if not exists public.exam_access (
  id          uuid primary key default gen_random_uuid(),
  exam_id     uuid not null references public.exams(id)    on delete cascade,
  teacher_id  uuid not null references public.profiles(id) on delete cascade,
  granted_by  uuid          references public.profiles(id) on delete set null,
  created_at  timestamptz not null default now(),
  unique (exam_id, teacher_id)
);
create index if not exists exam_access_teacher_idx on public.exam_access (teacher_id);
create index if not exists exam_access_exam_idx    on public.exam_access (exam_id);

alter table public.exam_access enable row level security;

-- Baca grant: admin, guru pemilik grant, atau pembuat ujian.
-- Tulis (insert/delete) HANYA lewat service-role di server action (tak ada
-- policy write -> klien default ditolak).
drop policy if exists "exam_access_read" on public.exam_access;
create policy "exam_access_read"
  on public.exam_access for select to authenticated
  using (
    public.is_admin()
    or teacher_id = auth.uid()
    or exists (select 1 from public.exams e where e.id = exam_id and e.created_by = auth.uid())
  );

-- 2) Helper: apakah user (guru) punya grant ke ujian ini -----------------
create or replace function public.has_exam_grant(target_exam_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.exam_access ea
    where ea.exam_id = target_exam_id
      and ea.teacher_id = auth.uid()
  )
$$;

-- 3) Policy SELECT untuk guru yang di-grant (READ-only) -------------------
--    Owner tetap FOR ALL (dari phase7). Ini menambah hak BACA saja.
drop policy if exists "exams_granted_select" on public.exams;
create policy "exams_granted_select"
  on public.exams for select to authenticated
  using (public.has_exam_grant(id));

drop policy if exists "questions_granted_select" on public.questions;
create policy "questions_granted_select"
  on public.questions for select to authenticated
  using (public.has_exam_grant(exam_id));

drop policy if exists "options_granted_select" on public.options;
create policy "options_granted_select"
  on public.options for select to authenticated
  using (exists (
    select 1 from public.questions q
    where q.id = question_id and public.has_exam_grant(q.exam_id)
  ));

drop policy if exists "student_sessions_granted_select" on public.student_sessions;
create policy "student_sessions_granted_select"
  on public.student_sessions for select to authenticated
  using (public.has_exam_grant(exam_id));

drop policy if exists "student_answers_granted_select" on public.student_answers;
create policy "student_answers_granted_select"
  on public.student_answers for select to authenticated
  using (exists (
    select 1 from public.student_sessions s
    where s.id = session_id and public.has_exam_grant(s.exam_id)
  ));

-- 4) Policy UPDATE untuk guru yang di-grant (NILAI ESSAY) -----------------
--    Hanya menilai: update jawaban & skor sesi. TIDAK mencakup exams/questions.
drop policy if exists "student_answers_granted_update" on public.student_answers;
create policy "student_answers_granted_update"
  on public.student_answers for update to authenticated
  using (exists (
    select 1 from public.student_sessions s
    where s.id = session_id and public.has_exam_grant(s.exam_id)
  ))
  with check (exists (
    select 1 from public.student_sessions s
    where s.id = session_id and public.has_exam_grant(s.exam_id)
  ));

drop policy if exists "student_sessions_granted_update" on public.student_sessions;
create policy "student_sessions_granted_update"
  on public.student_sessions for update to authenticated
  using (public.has_exam_grant(exam_id))
  with check (public.has_exam_grant(exam_id));

-- ============================================================
-- VERIFIKASI:
--   select count(*) from public.exam_access;
-- ============================================================
