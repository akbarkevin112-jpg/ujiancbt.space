-- ============================================================
-- PERBAIKAN ISOLASI TENANT (URGENT)
-- phase7_security_hardening.sql menimpa can_access_exam() & policy exams milik
-- f1_multitenancy menjadi TIDAK ter-scope institusi (is_admin() berlaku untuk
-- admin MANA PUN), sehingga admin satu sekolah bisa melihat data sekolah lain.
-- Migrasi ini MENGEMBALIKAN scope institusi. Idempoten — aman dijalankan ulang.
-- Jalankan di Supabase -> SQL Editor.
-- ============================================================

-- 1) can_access_exam: super_admin (semua) ATAU pembuat ujian ATAU admin DI
--    INSTITUSI yang sama. Dipakai policy questions/options/sessions/answers/seb.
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
        public.is_super_admin()
        or e.created_by = auth.uid()
        or (public.is_admin() and e.institution_id = public.current_institution_id())
      )
  )
$$;

-- 2) Policy exams: admin hanya ujian institusinya (bukan semua institusi).
drop policy if exists "exams_admin_all_teacher_own" on public.exams;
create policy "exams_admin_all_teacher_own"
  on public.exams
  for all
  to authenticated
  using (
    public.is_super_admin()
    or created_by = auth.uid()
    or (public.is_admin() and institution_id = public.current_institution_id())
  )
  with check (
    public.is_super_admin()
    or created_by = auth.uid()
    or (public.is_admin() and institution_id = public.current_institution_id())
  );

-- Catatan: policy questions/options/student_sessions/student_answers/seb dari
-- phase7 memakai can_access_exam(), jadi otomatis ikut ter-scope setelah (1).
-- Policy *_granted_select (akses rekap guru) dari migration_exam_access tetap
-- berlaku terpisah (read-only).

-- ============================================================
-- VERIFIKASI (login sebagai admin sekolah A, jalankan via app):
--   Dashboard & daftar ujian HANYA menampilkan ujian sekolah A.
-- ============================================================
