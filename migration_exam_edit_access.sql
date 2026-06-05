-- ============================================================
-- AKSES EDIT ujian & soal untuk guru yang di-grant (admin/pembuat), bisa dicabut.
-- Memperluas exam_access dengan access_level ('rekap' | 'edit').
--   - 'rekap' (default, perilaku lama): lihat/monitor/nilai essay (read + grade).
--   - 'edit' : BOLEH ubah ujian + kelola soal/opsi. TIDAK termasuk hapus ujian,
--              kelola kode SEB, atau hapus log siswa (tetap milik admin/pembuat).
--
-- CATATAN KEAMANAN: update tabel `exams` SENGAJA tidak diberi policy RLS untuk
-- grantee — dilakukan via service-role + guard kode (decideExamAccess "edit")
-- agar grantee tak bisa mengubah created_by/institution_id (anti eskalasi owner).
-- Soal/opsi tak punya kolom kepemilikan → aman lewat RLS.
-- IDEMPOTEN. Jalankan di Supabase -> SQL Editor.
-- ============================================================

alter table public.exam_access
  add column if not exists access_level text not null default 'rekap';

-- Helper: guru punya grant EDIT ke ujian ini.
create or replace function public.has_exam_edit_grant(target_exam_id uuid)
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
      and ea.access_level = 'edit'
  )
$$;

-- RLS: grantee-edit boleh KELOLA SOAL (insert/update/delete/select) pada ujian itu.
drop policy if exists "questions_edit_grant_all" on public.questions;
create policy "questions_edit_grant_all"
  on public.questions for all to authenticated
  using (public.has_exam_edit_grant(exam_id))
  with check (public.has_exam_edit_grant(exam_id));

-- RLS: grantee-edit boleh KELOLA OPSI soal pada ujian itu.
drop policy if exists "options_edit_grant_all" on public.options;
create policy "options_edit_grant_all"
  on public.options for all to authenticated
  using (exists (
    select 1 from public.questions q
    where q.id = question_id and public.has_exam_edit_grant(q.exam_id)
  ))
  with check (exists (
    select 1 from public.questions q
    where q.id = question_id and public.has_exam_edit_grant(q.exam_id)
  ));

-- ============================================================
-- VERIFIKASI:
--   select access_level, count(*) from public.exam_access group by 1;
-- ============================================================
