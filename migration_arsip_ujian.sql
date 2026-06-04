-- Arsip ujian: sembunyikan ujian lama dari daftar tanpa menghapusnya.
-- Jalankan di SQL Editor Supabase (PRODUKSI).
--
-- archived_at NULL  = ujian aktif (tampil di daftar).
-- archived_at terisi = ujian diarsipkan (hanya tampil di tampilan "Arsip").
--
-- Kode aplikasi defensif: bila kolom belum ada, semua ujian dianggap aktif
-- (daftar & form tetap jalan sebelum migrasi dijalankan).

ALTER TABLE public.exams
  ADD COLUMN IF NOT EXISTS archived_at timestamptz;

COMMENT ON COLUMN public.exams.archived_at IS 'Waktu ujian diarsipkan. NULL = aktif, terisi = diarsipkan.';
