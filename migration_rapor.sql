-- migration_rapor.sql — Fitur Panel Rapor (Akademik & Keasramaan)
-- Additive & non-destruktif. Jalankan di Supabase SQL Editor.
-- Scope per-institusi via current_institution_id() (sama seperti student_roster).

-- 1) Identitas Satuan Pendidikan + Kepala Sekolah (1 baris per institusi)
create table if not exists public.rapor_school_profile (
  institution_id uuid primary key references public.institutions(id) on delete cascade,
  npsn text,
  alamat text,
  kode_pos text,
  desa_kelurahan text,
  kecamatan text,
  kabupaten_kota text,
  provinsi text,
  website text,
  email text,
  kepala_sekolah_nama text,
  kepala_sekolah_nip text,
  updated_by uuid references public.profiles(id) on delete set null,
  updated_at timestamptz not null default now()
);

-- 2) Identitas Peserta Didik (1 baris per siswa roster)
create table if not exists public.rapor_student_profile (
  id uuid primary key default gen_random_uuid(),
  institution_id uuid not null references public.institutions(id) on delete cascade,
  roster_id uuid not null references public.student_roster(id) on delete cascade,
  nisn text,
  tempat_lahir text,
  tanggal_lahir date,
  jenis_kelamin text,
  agama text,
  status_keluarga text,
  anak_ke text,
  alamat text,
  no_telp text,
  diterima_kelas text,
  diterima_tanggal date,
  ayah_nama text,
  ibu_nama text,
  alamat_ortu text,
  telp_ortu text,
  ayah_pekerjaan text,
  ibu_pekerjaan text,
  wali_nama text,
  wali_alamat text,
  wali_telp text,
  wali_pekerjaan text,
  foto_url text,
  updated_by uuid references public.profiles(id) on delete set null,
  updated_at timestamptz not null default now(),
  unique (roster_id)
);

-- 3) Isi rapor per (siswa, semester): akademik + keasramaan dalam satu baris
create table if not exists public.rapor_entry (
  id uuid primary key default gen_random_uuid(),
  institution_id uuid not null references public.institutions(id) on delete cascade,
  roster_id uuid not null references public.student_roster(id) on delete cascade,
  semester text not null,
  -- Akademik (nilai per mapel + catatan/keputusan)
  akademik_nilai jsonb not null default '[]'::jsonb,
  akademik_keputusan text,
  akademik_catatan_tambahan text,
  akademik_catatan_wali_kelas text,
  wali_kelas_nama text,
  -- Keasramaan
  keasramaan_indikator jsonb not null default '[]'::jsonb,
  keasramaan_catatan text,
  wali_asuh_nama text,
  wali_asrama_nama text,
  updated_by uuid references public.profiles(id) on delete set null,
  updated_at timestamptz not null default now(),
  unique (roster_id, semester)
);

create index if not exists idx_rapor_student_profile_inst on public.rapor_student_profile (institution_id);
create index if not exists idx_rapor_entry_inst_sem on public.rapor_entry (institution_id, semester);

-- RLS: anggota institusi boleh kelola data rapor institusinya
alter table public.rapor_school_profile enable row level security;
alter table public.rapor_student_profile enable row level security;
alter table public.rapor_entry enable row level security;

drop policy if exists rapor_school_member_manage on public.rapor_school_profile;
create policy rapor_school_member_manage on public.rapor_school_profile
  for all
  using (institution_id = public.current_institution_id())
  with check (institution_id = public.current_institution_id());

drop policy if exists rapor_student_member_manage on public.rapor_student_profile;
create policy rapor_student_member_manage on public.rapor_student_profile
  for all
  using (institution_id = public.current_institution_id())
  with check (institution_id = public.current_institution_id());

drop policy if exists rapor_entry_member_manage on public.rapor_entry;
create policy rapor_entry_member_manage on public.rapor_entry
  for all
  using (institution_id = public.current_institution_id())
  with check (institution_id = public.current_institution_id());

-- Tambahan: nilai per mapel pada rapor akademik (idempotent — untuk tabel yang
-- mungkin sudah dibuat sebelum kolom ini ada).
alter table public.rapor_entry
  add column if not exists akademik_nilai jsonb not null default '[]'::jsonb;
