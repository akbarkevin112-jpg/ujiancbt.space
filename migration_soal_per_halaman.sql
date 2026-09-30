-- ============================================================================
-- migration_soal_per_halaman.sql
-- Tambah pengaturan "soal per halaman" ke ujian: guru bisa atur berapa soal
-- ditampilkan sekaligus dalam satu halaman saat siswa mengerjakan (1 = seperti
-- sekarang, satu soal per layar; >1 = beberapa soal digabung per halaman).
--
-- Jalankan sekali di Supabase SQL Editor (project produksi). Aman diulang.
-- ============================================================================

alter table public.exams
  add column if not exists soal_per_halaman integer not null default 1;

do $$
begin
  if not exists (
    select 1 from pg_constraint where conname = 'exams_soal_per_halaman_check'
  ) then
    alter table public.exams
      add constraint exams_soal_per_halaman_check check (soal_per_halaman between 1 and 20);
  end if;
end $$;
