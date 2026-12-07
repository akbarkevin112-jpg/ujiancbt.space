-- ============================================================================
-- migration_durasi_per_siswa.sql
-- Mode "waktu dihitung sejak siswa mulai" (opsi per ujian, default MATI).
--
-- exams.durasi_per_siswa (menit, null = mati): bila diisi, jam waktu_mulai–
-- waktu_selesai menjadi jendela untuk MULAI; tiap siswa dapat durasi penuh
-- sejak ia mulai (mulai 10.20, durasi 60 → selesai 11.20). Setelah
-- waktu_selesai tidak ada siswa baru yang bisa mulai, jadi ujian paling lambat
-- berakhir di waktu_selesai + durasi_per_siswa.
--
-- student_sessions.waktu_mulai_pengerjaan: saat siswa pertama membuka soal
-- (atau memulai percobaan ulang); masuk sebelum jam mulai dicatat sebagai jam
-- mulai ujian. Patokan batas waktu siswa itu.
--
-- Kolom baru nullable tanpa default → hanya ubah metadata (instan, tanpa
-- menulis ulang tabel), aman dijalankan saat ujian sedang berlangsung.
-- Jalankan sekali di Supabase SQL Editor (project produksi). Aman diulang.
-- ============================================================================

alter table public.exams
  add column if not exists durasi_per_siswa integer;

do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'exams_durasi_per_siswa_check') then
    alter table public.exams
      add constraint exams_durasi_per_siswa_check
      check (durasi_per_siswa is null or durasi_per_siswa between 1 and 1440);
  end if;
end $$;

comment on column public.exams.durasi_per_siswa is
  'Menit per siswa. Terisi = waktu dihitung sejak siswa mulai (waktu_mulai–waktu_selesai = jendela mulai). Null = semua siswa berhenti di waktu_selesai.';

alter table public.student_sessions
  add column if not exists waktu_mulai_pengerjaan timestamptz;

comment on column public.student_sessions.waktu_mulai_pengerjaan is
  'Saat siswa pertama membuka soal / memulai percobaan ulang. Patokan batas waktu mode durasi per siswa.';

-- Muat ulang cache skema PostgREST agar kolom baru langsung terbaca API.
notify pgrst, 'reload schema';
