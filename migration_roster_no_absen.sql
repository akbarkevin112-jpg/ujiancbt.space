-- ============================================================================
-- migration_roster_no_absen.sql
-- Nomor absen per siswa di roster, dipakai untuk mengurutkan rekap/ekspor nilai
-- ("Urutan siswa: Nomor absen").
--
-- - Kolom baru student_roster.no_absen (boleh kosong).
-- - Roster lama dinomori A–Z per kelas (urutan yang selama ini tampil). Guru bisa
--   mengubahnya dengan menempel daftar bernomor ("1. Andi") di menu Roster.
--
-- Jalankan sekali di Supabase SQL Editor (project produksi). Aman diulang:
-- penomoran awal hanya mengisi baris yang no_absen-nya masih kosong.
-- ============================================================================

alter table public.student_roster
  add column if not exists no_absen integer;

comment on column public.student_roster.no_absen is 'Nomor absen siswa di kelasnya; urutan rekap & ekspor nilai.';

-- Penomoran awal A–Z per (sekolah, kelas), melanjutkan nomor yang sudah ada.
with numbered as (
  select
    r.id,
    coalesce(m.max_no, 0)
      + row_number() over (partition by r.institution_id, lower(r.kelas) order by lower(r.nama), r.nama) as no_baru
  from public.student_roster r
  left join (
    select institution_id, lower(kelas) as kelas_key, max(no_absen) as max_no
    from public.student_roster
    group by institution_id, lower(kelas)
  ) m on m.institution_id = r.institution_id and m.kelas_key = lower(r.kelas)
  where r.no_absen is null
)
update public.student_roster r
set no_absen = numbered.no_baru
from numbered
where r.id = numbered.id;

create index if not exists idx_student_roster_absen
  on public.student_roster (institution_id, kelas, no_absen);

-- VERIFIKASI:
--   select kelas, count(*) as siswa, count(no_absen) as bernomor, max(no_absen) as no_terbesar
--   from public.student_roster group by kelas order by kelas;
