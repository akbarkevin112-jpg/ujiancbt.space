-- Jalankan query ini di SQL Editor Supabase Anda
ALTER TABLE public.exams
ADD COLUMN proctor_pin text;

COMMENT ON COLUMN public.exams.proctor_pin IS 'Kode khusus yang digunakan oleh pengawas untuk membuka layar ujian siswa yang melanggar/terkunci (Anti-Cheat). Berbeda dengan Kode Keluar SEB.';
