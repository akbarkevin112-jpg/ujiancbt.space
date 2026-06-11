-- ============================================================
-- migration_exclude_question.sql
-- "Hapus soal dari penilaian" — keluarkan soal cacat dari perhitungan skor
-- TANPA menghapusnya dari bank soal. Skor siswa dihitung ulang atas soal yang
-- tersisa (re-normalisasi). Additive & idempotent.
--
-- excluded_from_scoring = true  → soal tidak ikut dinilai (rekap, skor, ekspor).
--   Soal tetap utuh di Kelola Soal; bisa dipulihkan (set kembali false).
--
-- Kode aplikasi DEFENSIF: bila kolom belum ada, semua soal dianggap ikut dinilai
-- (fitur inert sampai migrasi dijalankan).
-- ============================================================

ALTER TABLE public.questions
  ADD COLUMN IF NOT EXISTS excluded_from_scoring boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS excluded_at timestamptz;

COMMENT ON COLUMN public.questions.excluded_from_scoring IS
  'true = soal dikeluarkan dari penilaian (skor re-normalisasi atas soal tersisa). Soal tetap ada di Kelola Soal.';
COMMENT ON COLUMN public.questions.excluded_at IS 'Waktu soal terakhir dikeluarkan dari penilaian (informasi).';

-- ============================================================================
-- VERIFIKASI:
--   select count(*) from public.questions where excluded_from_scoring;
-- ============================================================================
