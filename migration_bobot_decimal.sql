-- Bobot soal desimal — agar 30/40 soal bisa berbobot rata & total tepat 100
-- (mis. 40 soal × 2.5 = 100). Jalankan di SQL Editor Supabase (PRODUKSI).
--
-- Mengubah questions.bobot dari integer → double precision.
-- Cast int→double precision aman (tidak ada kehilangan data). Default tetap 1.
-- Kode aplikasi sudah merapikan tampilan (formatPoin) & auto-distribute desimal.

ALTER TABLE public.questions
  ALTER COLUMN bobot TYPE double precision USING bobot::double precision;

COMMENT ON COLUMN public.questions.bobot IS 'Bobot/poin soal (boleh desimal, mis. 2.5). Skor akhir tetap dinormalisasi (raw/total)×100.';

-- VERIFIKASI:
--   select id, bobot from public.questions limit 5;
