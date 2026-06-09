-- Tombol "Nonaktifkan Ujian": kolom 'aktif' pada exams.
--   aktif = true  → ujian normal (default).
--   aktif = false → dinonaktifkan pengajar: siswa TIDAK bisa masuk/melanjutkan,
--                   meski masih dalam rentang waktu. Berbeda dari arsip (sekadar
--                   sembunyi dari daftar) dan hapus (permanen).
-- Jalankan di SQL Editor Supabase (PRODUKSI). Additive & idempotent.
-- Kode aplikasi defensif: bila kolom belum ada, semua ujian dianggap aktif.

ALTER TABLE public.exams
  ADD COLUMN IF NOT EXISTS aktif boolean NOT NULL DEFAULT true;

COMMENT ON COLUMN public.exams.aktif IS 'true = ujian aktif (default). false = dinonaktifkan pengajar: siswa tidak bisa masuk/melanjutkan.';
