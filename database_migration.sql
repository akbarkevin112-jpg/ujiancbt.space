-- ==============================================================================
-- MIGRATION SCRIPT: Fitur Pengacakan Soal & Opsi (Randomization Feature)
-- ==============================================================================
-- Instruksi: 
-- Jalankan skrip ini di Supabase SQL Editor Anda untuk menambahkan dukungan 
-- pengacakan soal pada tabel database CBT yang sudah ada.
-- ==============================================================================

-- 1. Tambahkan kolom acak_soal & acak_opsi ke tabel exams
ALTER TABLE exams 
ADD COLUMN IF NOT EXISTS acak_soal BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN IF NOT EXISTS acak_opsi BOOLEAN NOT NULL DEFAULT false;

-- 2. Tambahkan kolom terikat_sebelumnya ke tabel questions
ALTER TABLE questions
ADD COLUMN IF NOT EXISTS terikat_sebelumnya BOOLEAN NOT NULL DEFAULT false;

-- Keterangan:
-- - `acak_soal`: Jika true, urutan soal diacak per siswa menggunakan Seeded PRNG.
-- - `acak_opsi`: Jika true, urutan pilihan ganda diacak per siswa.
-- - `terikat_sebelumnya`: Jika true, soal ini akan diikat sebagai satu "Blok" bersama 
--    dengan soal sebelumnya saat proses pengacakan berlangsung.
