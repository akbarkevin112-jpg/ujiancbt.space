-- ============================================================================
-- migration_gabung_halaman.sql
-- Pengelompokan halaman ujian CUSTOM per-soal: guru bisa gabungkan soal
-- tertentu (mis. 1-5, lalu 8-10) ke satu halaman saat siswa mengerjakan,
-- independen dari setelan "Soal per Halaman" (N) dan independen dari fitur
-- "soal berantai" (terikat_sebelumnya — yang menambahkan banner "saling
-- berkaitan"). Toggle "Gabung Halaman" murni soal tata letak halaman.
--
-- Jalankan sekali di Supabase SQL Editor (project produksi). Aman diulang.
-- ============================================================================

alter table public.questions
  add column if not exists gabung_halaman_sebelumnya boolean not null default false;
