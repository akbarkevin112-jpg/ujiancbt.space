-- Migrasi E3 — Rilis nilai ke siswa (terkontrol guru)
-- Jalankan query ini di SQL Editor Supabase Anda.
--
-- Menambah dua kolom pada tabel exams:
--   results_published     : true bila guru sudah merilis nilai ke siswa.
--   results_published_at  : kapan terakhir nilai dirilis (untuk info).
--
-- Default false → semua ujian lama otomatis "belum dirilis" (aman, tidak
-- mengubah perilaku sampai guru menekan tombol Rilis). Kode aplikasi ditulis
-- defensif: bila kolom ini belum ada, sistem menganggap "belum dirilis".

ALTER TABLE public.exams
  ADD COLUMN IF NOT EXISTS results_published boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS results_published_at timestamptz;

COMMENT ON COLUMN public.exams.results_published IS 'Bila true, siswa dapat melihat skor mereka di halaman selesai ujian. Dikontrol guru/admin lewat tombol Rilis Nilai.';
COMMENT ON COLUMN public.exams.results_published_at IS 'Waktu terakhir nilai dirilis ke siswa (informasi).';
