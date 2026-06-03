-- Migrasi E2 — Roster peserta (identitas siswa rapi)
-- Jalankan di SQL Editor Supabase (PRODUKSI agar aktif di situs live).
--
-- 1) Tabel student_roster: daftar nama siswa per kelas per sekolah (reusable).
-- 2) Kolom exams.peserta_mode: 'bebas' (default, seperti sekarang) atau 'roster'
--    (peserta harus cocok dengan nama di roster kelasnya).
--
-- Kode aplikasi ditulis defensif: bila migrasi ini belum dijalankan, semua
-- ujian berperilaku 'bebas' (login siswa & buat/edit ujian tetap normal).

-- ----------------------------------------------------------------------------
-- 1) student_roster
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.student_roster (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  institution_id  uuid NOT NULL REFERENCES public.institutions(id) ON DELETE CASCADE,
  kelas           text NOT NULL,
  nama            text NOT NULL,
  created_by      uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at      timestamptz NOT NULL DEFAULT now()
);

-- Cegah duplikat nama dalam satu kelas per sekolah (case-insensitive).
CREATE UNIQUE INDEX IF NOT EXISTS idx_student_roster_unique
  ON public.student_roster (institution_id, lower(kelas), lower(nama));

-- Lookup cepat saat login siswa (per sekolah + kelas).
CREATE INDEX IF NOT EXISTS idx_student_roster_lookup
  ON public.student_roster (institution_id, kelas);

ALTER TABLE public.student_roster ENABLE ROW LEVEL SECURITY;

-- Admin & guru anggota institusi mengelola roster institusinya.
-- (Lookup saat login siswa dilakukan server-side via Service Role / bypass RLS.)
DROP POLICY IF EXISTS "roster_member_manage" ON public.student_roster;
CREATE POLICY "roster_member_manage"
  ON public.student_roster FOR ALL TO authenticated
  USING (public.is_super_admin() OR institution_id = public.current_institution_id())
  WITH CHECK (public.is_super_admin() OR institution_id = public.current_institution_id());

-- ----------------------------------------------------------------------------
-- 2) exams.peserta_mode
-- ----------------------------------------------------------------------------
ALTER TABLE public.exams
  ADD COLUMN IF NOT EXISTS peserta_mode text NOT NULL DEFAULT 'bebas';

COMMENT ON COLUMN public.exams.peserta_mode IS 'bebas = nama/kelas diketik bebas (default); roster = nama harus cocok dengan student_roster kelas tsb (nama disimpan kanonik agar rekap bersih).';

-- ============================================================================
-- VERIFIKASI:
--   select count(*) from public.student_roster;
--   select peserta_mode, count(*) from public.exams group by peserta_mode;
-- ============================================================================
