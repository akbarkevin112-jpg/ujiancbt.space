-- migration_penilaian.sql — Penilaian rapor (7 kategori). Additive & idempotent.
-- Jalankan di Supabase SQL Editor.

create table if not exists public.ref_mapel (id int primary key, nama text not null);
create table if not exists public.ref_nonakademik (id int primary key, grup text, detail text not null);
create table if not exists public.ref_kokuri (id int primary key, nama text not null);
create table if not exists public.ref_ekskul (id int primary key, nama text not null);
create table if not exists public.ref_predikat (id int primary key, nama text not null);
create table if not exists public.ref_prestasi_jenis (id int primary key, nama text not null);
create table if not exists public.ref_prestasi_tingkat (id int primary key, nama text not null);

insert into public.ref_mapel (id, nama) values
  (1, 'Pendidikan Agama dan Budi Pekerti'),
  (2, 'Pendidikan Jasmani Olahraga dan Kesehatan'),
  (3, 'Bimbingan dan Konseling'),
  (4, 'Pendidikan Pancasila'),
  (5, 'Bahasa Indonesia'),
  (6, 'Matematika'),
  (7, 'Ilmu Pengetahuan Alam'),
  (8, 'Ilmu Pengetahuan Sosial'),
  (9, 'Bahasa Inggris'),
  (10, 'Seni dan Budaya'),
  (11, 'Informatika'),
  (12, 'Ilmu Pengetahuan Alam dan Sosial'),
  (13, 'Sejarah'),
  (14, 'Biologi'),
  (15, 'Fisika'),
  (16, 'Kimia'),
  (17, 'Geografi'),
  (18, 'Ekonomi'),
  (19, 'Sosiologi'),
  (20, 'Antropologi'),
  (21, 'Mapel SD'),
  (22, 'Pilihan'),
  (24, 'Seni, Budaya dan Prakarya'),
  (25, 'Mata Pelajaran Pilihan'),
  (26, 'Muatan Lokal'),
  (10001, 'Seni Musik'),
  (10002, 'Seni Rupa'),
  (10003, 'Seni Teater'),
  (10004, 'Seni Tari'),
  (24001, 'Seni Musik'),
  (24002, 'Seni Rupa'),
  (24003, 'Seni Teater'),
  (24004, 'Seni Tari'),
  (24005, 'Prakarya Budi Daya'),
  (24006, 'Prakarya Kerajinan'),
  (24007, 'Prakarya Rekayasa'),
  (24008, 'Prakarya Pengolahan'),
  (25001, 'Koding dan Kecerdasan Artifisial'),
  (25002, 'Matematika Tingkat Lanjut'),
  (25003, 'Fisika Tingkat Lanjut'),
  (25004, 'Kimia Tingkat Lanjut'),
  (25005, 'Biologi Tingkat Lanjut'),
  (25006, 'Geografi Tingkat Lanjut'),
  (25007, 'Sejarah Tingkat Lanjut'),
  (25008, 'Sosiologi Tingkat Lanjut'),
  (25009, 'Ekonomi Tingkat Lanjut'),
  (25010, 'Bahasa Indonesia Tingkat Lanjut'),
  (25011, 'Bahasa Inggris Tingkat Lanjut'),
  (25012, 'Bahasa Arab'),
  (25013, 'Bahasa Jepang'),
  (25014, 'Bahasa Jerman'),
  (25015, 'Bahasa Korea'),
  (25016, 'Bahasa Mandarin'),
  (25017, 'Bahasa Perancis'),
  (25018, 'Antropologi Tingkat Lanjut'),
  (25019, 'Informatika Tingkat Lanjut'),
  (25020, 'Prakarya & kewirausahan'),
  (25021, 'Prakarya Budidaya'),
  (25023, 'Agribisnis Tanaman Perkebunan'),
  (25024, 'Baca tulis Al-quran'),
  (25025, 'Koding Industri'),
  (25026, 'Pendidikan Lingkungan Hidup'),
  (25027, 'Urban Farming'),
  (25028, 'Desain Grafis'),
  (25029, 'Kewirausahan'),
  (26001, 'Bahasa Bali'),
  (26002, 'Bahasa Banjar'),
  (26003, 'Bahasa Bugis'),
  (26004, 'Bahasa Dayak'),
  (26005, 'Bahasa Jawa'),
  (26006, 'Bahasa Makassar'),
  (26007, 'Bahasa Sunda'),
  (26008, 'Bahasa Tolaki'),
  (26009, 'BMR (Budaya Melayu Riau)'),
  (26010, 'BTA & Budaya Banjar'),
  (26011, 'Budaya Melayu Riau'),
  (26012, 'Keminangkabauan')
on conflict (id) do update set nama = excluded.nama;

insert into public.ref_nonakademik (id, grup, detail) values
  (1, 'KETAATAN IBADAH', 'Konsistensi beribadah'),
  (2, 'KETAATAN IBADAH', 'Etika beribadah'),
  (3, 'KETAATAN IBADAH', 'Memiliki sikap toleransi'),
  (4, 'KETAATAN IBADAH', 'Sikap modern'),
  (5, 'PERILAKU HIDUP BERSIH DAN SEHAT (PHBS)', 'Bangun dan tidur sesuai jadwal asrama'),
  (6, 'PERILAKU HIDUP BERSIH DAN SEHAT (PHBS)', 'Mandi 2 kali sehari'),
  (7, 'PERILAKU HIDUP BERSIH DAN SEHAT (PHBS)', 'Gosok gigi 2 kali sehari'),
  (8, 'PERILAKU HIDUP BERSIH DAN SEHAT (PHBS)', 'Kebersihan kuku dan rambut'),
  (9, 'PERILAKU HIDUP BERSIH DAN SEHAT (PHBS)', 'Kebersihan pakaian'),
  (10, 'PERILAKU HIDUP BERSIH DAN SEHAT (PHBS)', 'Membuang sampah pada tempatnya'),
  (11, 'PERILAKU HIDUP BERSIH DAN SEHAT (PHBS)', 'Membersihkan MCK'),
  (12, 'PERILAKU HIDUP BERSIH DAN SEHAT (PHBS)', 'Olahraga teratur'),
  (13, 'PERILAKU HIDUP BERSIH DAN SEHAT (PHBS)', 'Tidak merokok'),
  (14, 'PERILAKU HIDUP BERSIH DAN SEHAT (PHBS)', 'Memanfaatkan fasilitas kesehatan'),
  (15, 'KEDISIPLINAN', 'Kehadiran tepat waktu'),
  (16, 'KEDISIPLINAN', 'Keaktifan menghadiri kegiatan'),
  (17, 'KEDISIPLINAN', 'Kemampuan beradaptasi'),
  (18, 'KEDISIPLINAN', 'Tanggung jawab dalam melaksanakan tugas'),
  (19, 'KEDISIPLINAN', 'Menaati tata tertib di sekolah dan asrama'),
  (20, 'KEPEDULIAN DAN EMPATI', 'Mencegah tindak kekerasan'),
  (21, 'KEPEDULIAN DAN EMPATI', 'Empati'),
  (22, 'KEPEDULIAN DAN EMPATI', 'Mengapresiasi'),
  (23, 'KEPEDULIAN DAN EMPATI', 'Suka membantu'),
  (24, 'KEPEDULIAN DAN EMPATI', 'Suka bekerja sama'),
  (25, 'KETERAMPILAN SOSIAL', 'Kemampuan mengelola emosi'),
  (26, 'KETERAMPILAN SOSIAL', 'Kemampuan berkomunikasi'),
  (27, 'KETERAMPILAN SOSIAL', 'Kemampuan bersahabat'),
  (28, 'KETERAMPILAN SOSIAL', 'Mencegah konflik'),
  (29, 'KETERAMPILAN SOSIAL', 'Menghargai perbedaan'),
  (30, 'LITERASI DAN NUMERASI', 'Gemar membaca'),
  (31, 'LITERASI DAN NUMERASI', 'Gemar menulis'),
  (32, 'LITERASI DAN NUMERASI', 'Kemampuan mengelola uang saku'),
  (33, 'LITERASI DAN NUMERASI', 'Memiliki rasa ingin tahu yang tinggi'),
  (34, 'LITERASI DAN NUMERASI', 'Kemampuan literasi digital'),
  (35, 'KEMANDIRIAN', 'Percaya diri'),
  (36, 'KEMANDIRIAN', 'Mampu menjaga dan memelihara barang milik pribadi'),
  (37, 'KEMANDIRIAN', 'Menjaga ketertiban lingkungan'),
  (38, 'KEMANDIRIAN', 'Berani berpendapat meskipun berbeda'),
  (39, 'KEMANDIRIAN', 'Kemampuan mengambil keputusan'),
  (40, 'KEPEMIMPINAN', 'Kemampuan menjalin relasi secara demokratis'),
  (41, 'KEPEMIMPINAN', 'Kemampuan mengorganisasi'),
  (42, 'KEPEMIMPINAN', 'Jujur'),
  (43, 'KEPEMIMPINAN', 'Cinta damai'),
  (44, 'KEPEMIMPINAN', 'Kreatif dan inovatif'),
  (45, 'SENI, BUDAYA, OLAHRAGA, AGAMA DAN SAINTEK', 'Kemampuan dalam seni olah suara'),
  (46, 'SENI, BUDAYA, OLAHRAGA, AGAMA DAN SAINTEK', 'Kemampuan dalam seni lukis/kaligrafi'),
  (47, 'SENI, BUDAYA, OLAHRAGA, AGAMA DAN SAINTEK', 'Kemampuan dalam seni tari'),
  (48, 'SENI, BUDAYA, OLAHRAGA, AGAMA DAN SAINTEK', 'Kemampuan dalam seni musik'),
  (49, 'SENI, BUDAYA, OLAHRAGA, AGAMA DAN SAINTEK', 'Kemampuan di bidang olahraga'),
  (50, 'SENI, BUDAYA, OLAHRAGA, AGAMA DAN SAINTEK', 'Kemampuan dalam bidang agama'),
  (51, 'SENI, BUDAYA, OLAHRAGA, AGAMA DAN SAINTEK', 'Kemampuan dalam bidang saintek'),
  (52, 'SENI, BUDAYA, OLAHRAGA, AGAMA DAN SAINTEK', 'Kemampuan dalam bidang budaya lokal'),
  (53, 'PENGEMBANGAN DIRI', 'Memiliki cita-cita'),
  (54, 'PENGEMBANGAN DIRI', 'Memiliki rencana melanjutkan pendidikan atau bekerja'),
  (55, 'PENGEMBANGAN DIRI', 'Mengikuti organisasi'),
  (56, 'PENGEMBANGAN DIRI', 'Mengikuti pelatihan vokasi'),
  (57, 'PENGEMBANGAN DIRI', 'Berprestasi atau berkarya'),
  (58, 'BAHASA ASING', 'Memiliki hafalan kosa kata'),
  (59, 'BAHASA ASING', 'Kemampuan memperkenalkan diri'),
  (60, 'BAHASA ASING', 'Kemampuan memahami rangkaian kalimat'),
  (61, 'BAHASA ASING', 'Kemampuan melakukan percakapan sehari-hari'),
  (62, 'BAHASA ASING', 'Kemampuan bercerita')
on conflict (id) do update set grup = excluded.grup, detail = excluded.detail;

insert into public.ref_kokuri (id, nama) values
  (1, 'Hidroponik'),
  (2, 'Akuaponik'),
  (3, 'Ecoprint'),
  (4, 'Ngebatik'),
  (5, 'Pandawa'),
  (6, 'Filter Air Sederhana'),
  (7, 'Pengolahan Sampah'),
  (8, 'Gaya Hidup Berkelanjutan'),
  (9, 'Suara Demokrasi'),
  (10, 'Pengelolaan Sampah'),
  (11, 'Pengolahan Sampah Daur Ulang'),
  (12, 'Kewirausahaan'),
  (13, 'Teater Sejarah'),
  (14, 'Maket Energi Terbarukan'),
  (15, 'Maket Kenampakan Daerah'),
  (16, 'Pembiasaan 7KAIH'),
  (17, 'Literasi Numerasi'),
  (18, 'Panca Insun Berbintang'),
  (19, 'Jumat BeRAKSI'),
  (20, 'Studi Lapangan'),
  (21, 'Kunjungan Kerohanian'),
  (22, 'Kunjungan Industri'),
  (23, 'Peringatan Kepahlawanan'),
  (24, 'Peringatan Keagamaan'),
  (25, 'Senam'),
  (26, 'Sekolah Ramah Lingkungan dan Sehat'),
  (27, 'Kewirausahaan Berbasis Sejarah dan Budaya Lokal'),
  (28, 'Kearifan lokal'),
  (29, 'Hidup Sehat')
on conflict (id) do update set nama = excluded.nama;

insert into public.ref_ekskul (id, nama) values
  (1, 'Pramuka'),
  (2, 'Sepakbola'),
  (3, 'Basket'),
  (4, 'Paduan Suara'),
  (5, 'Futsal'),
  (6, 'Paskibra'),
  (7, 'Palang Merah Remaja'),
  (8, 'Karya Tulis Ilmiah Remaja'),
  (9, 'Hitung Cepat'),
  (10, 'Klub Bahasa Inggris'),
  (11, 'Tenis Meja'),
  (12, 'Silat'),
  (13, 'Badminton'),
  (14, 'Hadroh'),
  (15, 'Teater'),
  (16, 'Tahfidz'),
  (17, 'Petanque'),
  (18, 'Bola Voli'),
  (19, 'Teknologi Kreatif'),
  (20, 'Gulat'),
  (21, 'Tinju'),
  (22, 'Taekwondo'),
  (23, 'Jurnalistik'),
  (24, 'Siswa Pecinta Alama'),
  (25, 'Catur'),
  (26, 'Klub Sejarah'),
  (27, 'Public Speaking'),
  (28, 'Jujitsu'),
  (29, 'Klub Sains'),
  (30, 'Rohani Islam'),
  (31, 'Karate'),
  (32, 'Bola Tangan'),
  (33, 'Klub Matematika'),
  (34, 'Melukis'),
  (35, 'Batik'),
  (36, 'Kriket'),
  (37, 'Pasukan Khusus'),
  (38, 'Digital Kreatif'),
  (39, 'Baca Tulis Alquran'),
  (40, 'Olimpiade'),
  (41, 'Triatlon'),
  (42, 'Marching Band'),
  (43, 'Renang'),
  (44, 'Seni Ukir'),
  (45, 'Klub Kimia'),
  (46, 'Musik/Band'),
  (47, 'Kerajinan Tangan'),
  (48, 'Kelas Memasak/Tata Boga'),
  (49, 'Kesenian Daerah'),
  (50, 'Atletik'),
  (51, 'Kerohanian'),
  (52, 'Multimedia'),
  (53, 'Panahan'),
  (54, 'Sepak Takraw'),
  (55, 'Senam'),
  (56, 'Seni Tari'),
  (57, 'Seni Vokal'),
  (58, 'Seni Musik'),
  (59, 'Seni Rupa'),
  (60, 'Bahasa Jepang'),
  (61, 'Kempo'),
  (62, 'Robotik'),
  (63, 'Teknologi Digital'),
  (64, 'Tarung Derajat'),
  (65, 'Kewirausahaan'),
  (66, 'Muaythai'),
  (67, 'Pusat Informasi dan Konseling Remaja'),
  (68, 'Qiroah'),
  (69, 'Tilawah'),
  (70, 'Habsyi'),
  (71, 'Patroli Keamanan Sekolah'),
  (72, 'Olahraga')
on conflict (id) do update set nama = excluded.nama;

insert into public.ref_predikat (id, nama) values
  (1, 'Sangat Baik'),
  (2, 'Baik'),
  (3, 'Cukup Baik')
on conflict (id) do update set nama = excluded.nama;

insert into public.ref_prestasi_jenis (id, nama) values
  (1, 'Sains'),
  (2, 'Seni'),
  (3, 'Olahraga'),
  (99, 'Lainnya')
on conflict (id) do update set nama = excluded.nama;

insert into public.ref_prestasi_tingkat (id, nama) values
  (1, 'Sekolah'),
  (2, 'Kecamatan'),
  (3, 'Kab/kota'),
  (4, 'Propinsi'),
  (5, 'Nasional'),
  (6, 'Internasional'),
  (7, 'Regional'),
  (99, 'Lainnya')
on conflict (id) do update set nama = excluded.nama;

-- ========== Tabel data per-siswa (institution-scoped) ==========
create table if not exists public.rapor_penilaian (
  id uuid primary key default gen_random_uuid(),
  institution_id uuid not null references public.institutions(id) on delete cascade,
  roster_id uuid not null references public.student_roster(id) on delete cascade,
  semester text not null,
  kategori text not null,           -- akademik | nonakademik | kokuri | ekskul | prestasi
  ref_id int,
  nilai text,
  deskripsi text,
  predikat_id int,
  tingkat_id int,
  keterangan text,
  updated_by uuid references public.profiles(id) on delete set null,
  updated_at timestamptz not null default now()
);
create index if not exists idx_rapor_penilaian_lookup on public.rapor_penilaian (institution_id, semester, kategori);
create index if not exists idx_rapor_penilaian_roster on public.rapor_penilaian (roster_id, semester, kategori);

create table if not exists public.rapor_absensi (
  id uuid primary key default gen_random_uuid(),
  institution_id uuid not null references public.institutions(id) on delete cascade,
  roster_id uuid not null references public.student_roster(id) on delete cascade,
  semester text not null,
  bulan int not null,
  hadir int, hadir_keterangan text,
  ijin int, ijin_keterangan text,
  sakit int, sakit_keterangan text,
  alpa int, alpa_keterangan text,
  updated_by uuid references public.profiles(id) on delete set null,
  updated_at timestamptz not null default now(),
  unique (roster_id, semester, bulan)
);
create index if not exists idx_rapor_absensi_lookup on public.rapor_absensi (institution_id, semester);

create table if not exists public.rapor_keputusan (
  id uuid primary key default gen_random_uuid(),
  institution_id uuid not null references public.institutions(id) on delete cascade,
  roster_id uuid not null references public.student_roster(id) on delete cascade,
  semester text not null,
  tgl_terbit date,
  catatan_wali_kelas text,
  catatan_tambahan text,
  nilai_rata_mapel text,
  nilai_indikator text,
  nilai_ekskul text,
  nilai_absensi text,
  total text,
  status_kenaikan text,
  updated_by uuid references public.profiles(id) on delete set null,
  updated_at timestamptz not null default now(),
  unique (roster_id, semester)
);
create index if not exists idx_rapor_keputusan_lookup on public.rapor_keputusan (institution_id, semester);

-- ========== RLS ==========
-- Referensi: master global, boleh dibaca user login.
alter table public.ref_mapel enable row level security;
alter table public.ref_nonakademik enable row level security;
alter table public.ref_kokuri enable row level security;
alter table public.ref_ekskul enable row level security;
alter table public.ref_predikat enable row level security;
alter table public.ref_prestasi_jenis enable row level security;
alter table public.ref_prestasi_tingkat enable row level security;
do $$
declare t text;
begin
  foreach t in array array['ref_mapel','ref_nonakademik','ref_kokuri','ref_ekskul','ref_predikat','ref_prestasi_jenis','ref_prestasi_tingkat'] loop
    execute format('drop policy if exists %I_read on public.%I', t, t);
    execute format('create policy %I_read on public.%I for select using (auth.uid() is not null)', t, t);
  end loop;
end $$;

-- Data: anggota institusi boleh kelola data institusinya.
alter table public.rapor_penilaian enable row level security;
alter table public.rapor_absensi enable row level security;
alter table public.rapor_keputusan enable row level security;
do $$
declare t text;
begin
  foreach t in array array['rapor_penilaian','rapor_absensi','rapor_keputusan'] loop
    execute format('drop policy if exists %I_member_manage on public.%I', t, t);
    execute format('create policy %I_member_manage on public.%I for all using (institution_id = public.current_institution_id()) with check (institution_id = public.current_institution_id())', t, t);
  end loop;
end $$;
