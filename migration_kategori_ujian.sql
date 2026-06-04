-- Kategori/jenis penilaian per ujian: Ulangan Harian / STS / SAS.
-- Jalankan di SQL Editor Supabase (PRODUKSI).
--
-- Default 'ulangan_harian'. Kode aplikasi defensif: bila kolom belum ada,
-- kategori dianggap 'ulangan_harian' (form & daftar ujian tetap jalan sebelum
-- migrasi dijalankan).

ALTER TABLE public.exams
  ADD COLUMN IF NOT EXISTS kategori text NOT NULL DEFAULT 'ulangan_harian';

-- Batasi nilai yang sah (UH / STS / SAS).
ALTER TABLE public.exams
  DROP CONSTRAINT IF EXISTS exams_kategori_check;
ALTER TABLE public.exams
  ADD CONSTRAINT exams_kategori_check
  CHECK (kategori IN ('ulangan_harian', 'sts', 'sas'));

COMMENT ON COLUMN public.exams.kategori IS 'Jenis penilaian: ulangan_harian | sts | sas. Default ulangan_harian.';
