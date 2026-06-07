-- migration_superadmin_overrides.sql — Override kuota peserta per sekolah.
-- Additive & idempotent. Jalankan di Supabase SQL Editor.
--
-- Bila terisi, max_students_override menggantikan kuota preset paket (kecuali
-- founding yang sudah unlimited). NULL = ikut preset paket.
alter table public.institutions
  add column if not exists max_students_override int;
