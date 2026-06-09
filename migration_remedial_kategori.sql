-- Tambah kategori 'remedial' ke kategori ujian (UH / STS / SAS / Remedial).
-- Lanjutan dari migration_kategori_ujian.sql. Jalankan di SQL Editor Supabase (PRODUKSI).
-- Additive & idempotent: cukup memperbarui CHECK constraint agar 'remedial' sah.

-- Pastikan kolom ada (aman bila migration_kategori_ujian.sql belum dijalankan).
ALTER TABLE public.exams
  ADD COLUMN IF NOT EXISTS kategori text NOT NULL DEFAULT 'ulangan_harian';

-- Perbarui daftar nilai sah menjadi UH / STS / SAS / Remedial.
ALTER TABLE public.exams
  DROP CONSTRAINT IF EXISTS exams_kategori_check;
ALTER TABLE public.exams
  ADD CONSTRAINT exams_kategori_check
  CHECK (kategori IN ('ulangan_harian', 'sts', 'sas', 'remedial'));

COMMENT ON COLUMN public.exams.kategori IS 'Jenis penilaian: ulangan_harian | sts | sas | remedial. Default ulangan_harian.';
