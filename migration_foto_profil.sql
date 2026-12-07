-- ============================================================================
-- migration_foto_profil.sql
-- Foto profil guru/admin (halaman "Akun Saya").
--
-- profiles.avatar_url: URL publik foto (bucket question-images, awalan
-- avatars/<user_id>-...). Null = tampilkan inisial nama. Ditulis lewat server
-- (service role) setelah login dicek; file sudah diperkecil ±256 px.
--
-- Kolom nullable tanpa default → instan. Jalankan sekali di Supabase SQL
-- Editor (project produksi). Aman diulang.
-- ============================================================================

alter table public.profiles
  add column if not exists avatar_url text;

comment on column public.profiles.avatar_url is
  'URL publik foto profil (storage question-images/avatars/). Null = inisial nama.';

notify pgrst, 'reload schema';
