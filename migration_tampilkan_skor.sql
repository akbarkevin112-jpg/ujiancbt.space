-- ============================================================
-- Opsi "Tampilkan skor ke siswa" (per ujian). Bila false, halaman
-- "Ujian Selesai" tidak menampilkan skor; nilai tetap tersimpan dan
-- terlihat di rekap guru/admin. Default true = perilaku lama (skor tampil).
-- Idempoten — aman dijalankan ulang.
-- ============================================================

alter table public.exams
  add column if not exists tampilkan_skor boolean not null default true;

comment on column public.exams.tampilkan_skor is
  'Bila false, skor tidak ditampilkan ke siswa di halaman selesai ujian. Default true.';
