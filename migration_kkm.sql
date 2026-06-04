-- KKM (Kriteria Ketuntasan Minimal) per ujian — untuk penanda Tuntas/Remedial.
-- Jalankan di SQL Editor Supabase (PRODUKSI).
--
-- Default 75. Kode aplikasi defensif: bila kolom belum ada, KKM dianggap 75
-- (export & form ujian tetap jalan sebelum migrasi dijalankan).

ALTER TABLE public.exams
  ADD COLUMN IF NOT EXISTS kkm smallint NOT NULL DEFAULT 75;

COMMENT ON COLUMN public.exams.kkm IS 'Kriteria Ketuntasan Minimal (0-100). Skor di bawah nilai ini ditandai Remedial.';
