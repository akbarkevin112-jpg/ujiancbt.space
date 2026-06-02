-- Tambah kolom gambar (nullable) di tabel options.
-- Digunakan untuk soal Pilihan Ganda / Ganda Kompleks yang menampilkan
-- gambar pada opsi jawaban A/B/C/D/E.
ALTER TABLE public.options
ADD COLUMN IF NOT EXISTS gambar TEXT;
