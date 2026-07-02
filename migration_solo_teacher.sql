-- ====================== migration_solo_teacher.sql ======================
-- Akun "Guru Mandiri": role baru `teacher_solo` + jenis institusi `individual`.
--
-- teacher_solo  = guru individu yang mendaftar sendiri (bukan via undangan admin).
--                 Memiliki institusi sendiri ber-institution_type='individual',
--                 mengelola ujian/roster/rapor/hasil + langganannya sendiri,
--                 tanpa fitur kolaborasi sekolah (Kelola Guru/undangan).
-- institution_type = 'school' (default, sekolah) | 'individual' (guru mandiri).
--
-- Kode aplikasi defensif: bila kolom institution_type belum ada, semua institusi
-- dianggap 'school' (fitur guru mandiri inert sampai migrasi dijalankan).
--
-- CATATAN: jalankan migrasi ini SEBELUM men-deploy alur pendaftaran guru mandiri,
-- karena INSERT profiles.role='teacher_solo' membutuhkan nilai enum sudah ada.
-- ALTER TYPE ... ADD VALUE bersifat idempotent (IF NOT EXISTS) dan TIDAK boleh
-- dipakai pada nilai enum tsb di transaksi yang sama (di sini tidak dipakai).

ALTER TYPE public.user_role ADD VALUE IF NOT EXISTS 'teacher_solo';

ALTER TABLE public.institutions
  ADD COLUMN IF NOT EXISTS institution_type text NOT NULL DEFAULT 'school';

-- Jaga agar hanya nilai valid yang masuk (idempotent: buat constraint bila belum ada).
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'institutions_institution_type_check'
  ) THEN
    ALTER TABLE public.institutions
      ADD CONSTRAINT institutions_institution_type_check
      CHECK (institution_type IN ('school', 'individual'));
  END IF;
END $$;

COMMENT ON COLUMN public.institutions.institution_type IS 'Jenis tenant: school (sekolah, default) atau individual (guru mandiri / teacher_solo).';

-- Izinkan paket 'guru' pada institutions.plan (constraint F2 hanya gratis/basic/pro/institusi).
-- Tanpa ini, pendaftaran guru mandiri (plan='guru') ditolak (error 23514). Idempotent.
ALTER TABLE public.institutions DROP CONSTRAINT IF EXISTS institutions_plan_check;
ALTER TABLE public.institutions
  ADD CONSTRAINT institutions_plan_check
  CHECK (plan IN ('gratis','basic','pro','institusi','guru'));
