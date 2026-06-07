# Plan: Transformasi Portal Ujian → LMS Sekolah (multi-tenant, bertahap)

> Status: **DISETUJUI, BELUM DIEKSEKUSI.** Roadmap untuk dikerjakan kapan-kapan.
> Mulai dari Fase A. Tiap fase = migrasi sendiri + commit terpisah.

## Context

Portal CBT + Rapor akan dikembangkan jadi **LMS sekolah** yang saling terhubung
dalam satu ekosistem, **terisolasi per sekolah** (multi-tenant sudah ada via RLS
`current_institution_id()`). Tujuan: dashboard guru/siswa/admin, struktur
akademik formal, **tugas & pengumpulan**, **checklist tugas sebagai syarat ikut
SAS/STS**, **notifikasi lintas-peran**, plus materi ajar, pengumuman, dan
gradebook yang menyambung ke rapor.

Keputusan user (terkonfirmasi):
1. **Akun siswa ringan**: login **NISN + password**, sesi custom (BUKAN Supabase
   Auth) — hemat untuk ratusan siswa/anak.
2. **Modul**: Tugas+pengumpulan, Checklist syarat SAS/STS, Notifikasi
   lintas-peran, Dashboard siswa, **+ tambahan**: Mata Pelajaran & Materi ajar,
   Pengumuman, Gradebook (nilai tugas → rapor).
3. **Struktur akademik formal**: Kelas + Mapel + penugasan guru + enrollment.

Yang sudah ada & dipakai ulang:
- Multi-tenant + RLS `current_institution_id()` (lihat `migration_rapor.sql`).
- `student_roster` (id, institution_id, kelas text, nama) = anchor siswa;
  `rapor_student_profile` (NISN dll).
- Notifikasi: `notifications` (user_id→profiles), helper `src/lib/notify.ts`,
  UI `src/components/layout/NotificationBell.tsx` — **perlu digeneralisasi** ke siswa.
- Upload file: `src/app/api/upload/image/route.ts` + Supabase Storage.
- Auth/role guru-admin: `src/lib/auth.ts` (getActiveUser), middleware, DashboardLayout.
- Login siswa per-ujian: `src/app/(student)/*` (Nama+Kelas+Token, service-role).

Temuan penting (gap):
- **Siswa belum punya identitas persisten** (login per-ujian saja).
- **Belum ada entitas Kelas/Mapel/penugasan-guru/enrollment**.
- Notifikasi hanya untuk profiles (guru/admin).
- Siswa bukan user Supabase Auth → write siswa harus lewat **server action
  service-role** dgn scoping eksplisit (pola seperti alur ujian siswa sekarang),
  bukan RLS `auth.uid()`.

---

## Arsitektur fondasi

### A. Struktur akademik (Fase A)
Tabel baru (institution-scoped, RLS member_manage; admin kelola):
- `kelas (id uuid, institution_id, nama text, tingkat text, tahun_ajaran text,
  wali_kelas_id uuid→profiles null)`.
- `mata_pelajaran (id, institution_id, nama text, ref_mapel_id int→ref_mapel null)`.
- `kelas_mapel (id, institution_id, kelas_id, mapel_id, teacher_id→profiles)` —
  penugasan guru per (kelas, mapel). Unik (kelas_id, mapel_id).
- **Enrollment = `student_roster.kelas_id`** (1 siswa → 1 kelas; tambah kolom
  `kelas_id uuid→kelas` ke roster, backfill dari `kelas` teks per institusi;
  kolom teks `kelas` dipertahankan utk kompatibilitas).
- `exams.kelas_mapel_id` (nullable) — kaitkan ujian CBT ke (kelas,mapel) untuk
  gating & gradebook.

### B. Akun & sesi siswa ringan (Fase B)
- `student_auth (roster_id uuid pk→student_roster, username text unique per
  institusi (default NISN), password_hash text, must_change bool, last_login)`.
- Hash via Node `crypto.scrypt` (tanpa dependency baru) — `src/lib/student-auth.ts`
  (`hashPassword`, `verifyPassword`).
- **Sesi**: cookie httpOnly **bertanda-tangan HMAC** `{roster_id, institution_id,
  exp}` (secret env `STUDENT_SESSION_SECRET`). Helper `getStudentSession()` baca &
  verifikasi cookie. Tanpa Supabase Auth.
- Halaman `/siswa/login` (NISN+password) → set cookie. Route group `(siswa)` +
  `/siswa` dashboard; middleware lindungi `/siswa/**`.
- Admin: set/reset password siswa + **generate massal** (mis. password awal =
  NISN, `must_change`), di panel kelas.

### C. Notifikasi lintas-peran (Fase C)
- Generalisasi `notifications`: tambah `student_id uuid→student_roster null`,
  `user_id` jadi nullable; satu notif menyasar profile ATAU siswa. Index baru.
- `src/lib/notify.ts`: `notifyStudents([...])`. Bell siswa baca via sesi siswa
  (server action service-role). Pemicu dipasang di modul (tugas/pengumuman).

---

## Modul (fase berikutnya)

### D. Mata Pelajaran & Materi ajar
- `materi (id, institution_id, kelas_mapel_id, judul, konten text, lampiran
  jsonb[url,nama], created_by, created_at)`. Guru posting; siswa enrolled lihat.

### E. Tugas & pengumpulan
- `tugas (id, institution_id, kelas_mapel_id, judul, deskripsi, lampiran jsonb,
  deadline timestamptz, is_prasyarat bool, syarat_kategori text null
  (uh|sts|sas), created_by, created_at)`.
- `tugas_submission (id, tugas_id, roster_id, teks, file_url, submitted_at,
  status text (dikumpulkan|dinilai|dikembalikan), nilai numeric, feedback,
  graded_by, graded_at)`. Unik (tugas_id, roster_id).
- Upload: bucket privat baru `tugas-files`; route upload diperluas (izinkan sesi
  siswa, validasi tipe/ukuran, path per institusi) + **signed URL** untuk akses.
- Notif: tugas baru → siswa enrolled; pengumpulan → guru; dinilai → siswa.

### F. Checklist syarat SAS/STS
- Tugas `is_prasyarat=true` + `syarat_kategori` jadi prasyarat per (kelas,mapel).
- **Gating**: saat siswa membuka ujian CBT kategori STS/SAS yang terkait
  (`exams.kelas_mapel_id` / cocok mapel+kelas), cek semua tugas prasyarat punya
  submission ber-status dinilai/diterima oleh siswa itu. Pasang di alur akses
  ujian (`(student)/actions.ts` login/start ujian).
- View checklist: siswa (apa yang kurang) & guru (siapa yang eligible).

### G. Dashboard & Gradebook + Pengumuman
- Dashboard siswa `/siswa`: tugas jatuh tempo, nilai, jadwal ujian, pengumuman,
  progres checklist. Dashboard guru/admin diperkaya (kelas/mapel, antrean nilai).
- `pengumuman (id, institution_id, scope (sekolah|kelas), kelas_id null, judul,
  isi, created_by)` → tampil di dashboard + notifikasi.
- Gradebook: rekap nilai tugas + ujian per (kelas,mapel); tombol "kirim ke rapor"
  mengisi `rapor_penilaian` akademik (sambung ke fitur rapor yang sudah ada).

> Catatan: **Chat dipindah ke plan terpisah** (`Welcome Onboarding + Chat`) yang
> dieksekusi lebih dulu. Lihat plan itu; jangan duplikat di sini.

---

## Pola implementasi (dipakai tiap fase)
- Migrasi additive+idempotent per fase (`migration_lms_<fase>.sql`), RLS:
  data guru/admin = `member_manage` (`current_institution_id()`); data siswa
  ditulis via server action **service-role** dgn scoping `roster_id/institution_id`
  dari sesi siswa (RLS fallback: deny untuk anon). Tampilkan SQL inline di chat.
- Tipe di `src/types/index.ts`; server actions di `src/app/actions/*`; komponen
  di `src/components/*`; gating paket via `getLimitsFor()` (LMS = paket berbayar).
- Defensif `42P01` (fitur belum dimigrasi → UI tampil banner, tak crash).
- Nav: tambah menu (admin: Akademik/Kelas, Pengumuman; guru: Kelas Saya, Tugas,
  Materi; siswa: layout `(siswa)` baru).

## Fase & commit (commit per fase, push; auto-deploy)
1. **A — Struktur akademik**: tabel kelas/mapel/kelas_mapel + roster.kelas_id +
   admin UI (kelola kelas, mapel, assign guru, enroll).
2. **B — Akun & portal siswa**: student_auth, login/sesi, middleware, `/siswa`
   shell + dashboard skeleton, admin set/generate password.
3. **C — Notifikasi lintas-peran**: generalisasi notifications + bell siswa.
4. **D — Tugas & pengumpulan**: CRUD guru, submit+upload siswa, grading, notif.
5. **E — Checklist syarat SAS/STS**: prasyarat + gating akses ujian + view.
6. **F — Materi ajar + Pengumuman**.
7. **G — Dashboard polish + Gradebook→rapor**.

(Chat dipindah ke plan terpisah `Welcome Onboarding + Chat`. Tiap fase berdiri
sendiri & bisa dirilis; urutan A→B→C wajib lebih dulu. Mulai dari Fase A.)

## Verifikasi (tiap fase)
- `cd portal-ujian && npx tsc --noEmit && npm run lint && npx vitest run` lalu
  `npm run build` (background; EBUSY `.next` → `rm -rf .next` & ulang).
- Uji unit: helper sesi/hash siswa, gating checklist (murni), parser/aksi kunci.
- Uji manual per fase: admin buat kelas+mapel+assign guru+enroll → set password
  siswa → siswa login `/siswa` → guru buat tugas → siswa upload → guru nilai →
  cek notif tiap arah → coba akses SAS sebelum/sesudah checklist lengkap.
- Commit diakhiri `Co-Authored-By: Claude Opus 4.8 <noreply@anthropic.com>`.

## Catatan / risiko
- **Migrasi roster→kelas_id** menyentuh data live: additive (kolom nullable +
  backfill), tidak menghapus kolom `kelas` teks. Alur ujian siswa lama tetap jalan.
- **Keamanan sesi siswa**: cookie HMAC httpOnly + secret env; semua write siswa
  divalidasi server-side (service-role), tak percaya input klien. Upload siswa
  divalidasi ketat (tipe/ukuran) + bucket privat (signed URL).
- Perlu env baru `STUDENT_SESSION_SECRET` (di-set user di Vercel + .env.local).
- Ini roadmap besar (7 fase) — dieksekusi bertahap, bukan sekaligus.
