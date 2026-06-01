# Portal Ujian CBT

Portal Ujian CBT adalah aplikasi ujian berbasis web untuk admin, guru, dan siswa. Aplikasi ini dibangun dengan Next.js App Router, Supabase, Tailwind CSS, dan dirancang untuk dipakai bersama Safe Exam Browser (SEB).

Domain produksi yang sedang dipakai:

```text
https://ujiancbt.space
```

Start URL untuk konfigurasi SEB:

```text
https://ujiancbt.space/exam
```

## Status Singkat

Aplikasi saat ini sudah mencakup:

- Login admin dan guru menggunakan Supabase Auth.
- Registrasi guru public dengan status awal pending dan approval admin.
- Login siswa tanpa akun permanen, memakai nama, kelas, dan token ujian.
- Validasi token dan waktu ujian di sisi server.
- Mode ujian internal dan external.
- Halaman CBT internal dengan timer, navigasi soal, autosave jawaban, submit, dan scoring.
- Kode pengawas per ujian untuk membuka kunci anti-cheat.
- Kode Keluar SEB per ujian untuk menutup Safe Exam Browser dari halaman selesai ujian.
- Dashboard admin dan guru untuk kelola ujian, soal, bank soal, monitoring, hasil, dan kode SEB.
- Halaman admin untuk approve, reject, suspend, dan reactivate akun guru.
- Export hasil ujian internal ke CSV dan XLSX.
- Import soal dari DOCX, PDF, dan CSV.
- Theme light/dark.

Catatan penting: alur lama di pengaturan ujian sudah tidak dipakai. Flow keluar dari SEB sekarang memakai halaman `seb-quit`, API `seb_quit_codes`, dan `quitURL` SEB.

## Stack

- Next.js 16 App Router
- React 19
- TypeScript
- Tailwind CSS v4
- Supabase PostgreSQL
- Supabase Auth
- Supabase Realtime
- Zod
- ExcelJS
- Mammoth
- pdf-parse
- PapaParse
- Vercel
- Playwright dan Vitest untuk pengujian

## Peran Pengguna

### Admin

Admin dapat mengelola seluruh data ujian, bank soal, monitoring, hasil ujian, dan Kode Keluar SEB.
Admin juga dapat meninjau registrasi guru dan mengelola status akun guru.

Route utama:

```text
/admin
/admin/teachers
/admin/exams
/admin/bank-soal
/admin/seb-codes
```

### Guru

Guru dapat mengelola ujian miliknya sendiri, soal, hasil, monitoring, bank soal, dan kode SEB sesuai hak akses yang diberikan RLS.

Route utama:

```text
/teacher
/teacher/exams
/teacher/bank-soal
/teacher/seb-codes
```

### Registrasi Guru

Calon guru dapat mendaftar melalui:

```text
/register
```

Flow registrasi:

1. Guru mengisi nama, email, kontak, instansi, mapel, dan password.
2. Server membuat Supabase Auth user.
3. Server membuat profile dengan `role = teacher` dan `status = pending`.
4. Guru yang belum aktif diarahkan ke `/pending-approval`.
5. Admin membuka `/admin/teachers` untuk approve, reject, suspend, atau reactivate guru.
6. Guru dengan status `active` dapat masuk ke dashboard `/teacher`.

Status profile yang valid:

```text
pending
active
rejected
suspended
```

Catatan keamanan:

- Client tidak boleh mengirim atau menentukan `role` dan `status`.
- Public registration selalu menghasilkan role `teacher`.
- Hanya admin active yang boleh mengubah status guru.
- Akun non-active tidak bisa membuka dashboard admin/guru.

### Siswa

Siswa tidak memakai Supabase Auth. Siswa masuk lewat:

```text
/exam
```

Input siswa:

- Nama
- Kelas
- Token ujian

Server akan mengecek token, waktu mulai, waktu selesai, dan status sesi sebelum siswa diarahkan ke halaman ujian.

## Flow Ujian Siswa

1. Siswa membuka SEB dengan start URL `/exam`.
2. Siswa mengisi nama, kelas, dan token.
3. Server memvalidasi token dan waktu ujian.
4. Server membuat atau melanjutkan `student_sessions`.
5. Untuk ujian internal, siswa masuk ke halaman CBT.
6. Untuk ujian external, siswa diarahkan ke link external yang dikunci dalam shell ujian.
7. Jawaban disimpan bertahap ke `student_answers`.
8. Tombol selesai mengikuti durasi minimal dari konfigurasi ujian.
9. Submit manual internal hanya berjalan jika koneksi aman, autosave terakhir selesai, dan seluruh soal sudah terjawab.
10. Jika waktu habis, UI siswa dikunci, autosave pending dipaksa flush dengan timeout pendek, lalu sistem menjalankan submit otomatis.
11. Setelah submit atau waktu habis, siswa masuk halaman selesai.
12. Jika sedang memakai SEB, siswa menekan `Tutup SEB Sekarang`.
13. Siswa memasukkan Kode Keluar SEB dari pengawas yang berlaku untuk ujian tersebut.
14. Setelah kode valid, browser diarahkan ke `/api/seb/quit-trigger`.

## Safe Exam Browser

Konfigurasi SEB dihasilkan oleh:

```text
/api/seb/generate
```

File konfigurasi dapat diunduh dari:

```text
/admin/seb-codes
/teacher/seb-codes
```

Konfigurasi SEB saat ini dibuat dinamis berdasarkan origin request, sehingga jika file diunduh dari `https://ujiancbt.space`, maka:

```text
startURL = https://ujiancbt.space/exam
quitURL  = https://ujiancbt.space/api/seb/quit-trigger
```

Setting lockdown SEB mencakup fullscreen/kiosk mode, blokir minimize, maximize, close, taskbar, app switch, Alt+Tab, Alt+F4, Ctrl+Esc, Print Screen, klik kanan, devtools, dan opsi menu keamanan Windows yang tersedia di SEB.

Catatan pengujian: perilaku SEB tetap harus dites langsung di Windows dan versi SEB yang dipakai sekolah. Beberapa kombinasi tombol level sistem seperti Ctrl+Alt+Del bergantung pada dukungan dan izin SEB/Windows.

Checklist tes SEB sebelum ujian:

1. Download config dari domain resmi yang akan dipakai siswa.
2. Buka file `.seb` di perangkat Windows.
3. Login siswa test melalui start URL `/exam`.
4. Kerjakan dan submit ujian test.
5. Klik `Tutup SEB Sekarang` pada halaman selesai.
6. Masukkan Kode Keluar SEB sesuai ujian dari pengawas.
7. Pastikan aplikasi SEB benar-benar keluar.

SOP singkat pengawas:

- Siapkan satu Kode Keluar SEB aktif untuk setiap ujian yang sedang berjalan.
- Gunakan Kode Pengawas hanya untuk membuka lock anti-cheat.
- Gunakan Kode Keluar SEB hanya setelah siswa sudah berada di halaman selesai ujian.
- Regenerate kode jika kode tersebar ke ujian yang salah.
- Cabut kode aktif setelah sesi ujian selesai.

## Kode Pengawas dan Kode SEB

Ada dua jenis kode yang berbeda:

- Kode pengawas: disimpan di `exams.proctor_pin`, dipakai untuk membuka layar ujian yang terkunci karena anti-cheat.
- Kode Keluar SEB: disimpan di tabel `seb_quit_codes`, berlaku per `exam_id`, dipakai untuk menutup SEB dari halaman `seb-quit`.

Verifikasi Kode Keluar SEB memakai pasangan `sessionId + code`. Server mengambil `student_sessions.exam_id`, lalu hanya menerima kode aktif yang terikat ke ujian yang sama. Satu kode dapat dipakai beberapa peserta pada ujian yang sama, sedangkan pemakaian per peserta dicatat di `seb_quit_code_usages` dan status sesi berubah menjadi `exit_verified`.

Jangan samakan keduanya dengan alur lama. Flow utama sekarang hanya memakai Kode Pengawas dan Kode Keluar SEB.

Catatan keamanan: ujian hasil kloning bank soal saat ini dapat memakai PIN awal. Sebelum ujian dipakai sungguhan, ganti kode pengawas pada pengaturan ujian.

## Environment Variables

Gunakan `.env.example` sebagai template utama:

```bash
copy .env.example .env.local
```

Isi nilai berikut:

```env
NEXT_PUBLIC_BASE_URL=https://ujiancbt.space
NEXT_PUBLIC_SUPABASE_URL=https://[YOUR_PROJECT_REF].supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=ey...[YOUR_ANON_KEY]...
SUPABASE_SERVICE_ROLE_KEY=ey...[YOUR_SERVICE_ROLE_KEY]...
```

Catatan:

- `NEXT_PUBLIC_SUPABASE_URL` dan `NEXT_PUBLIC_SUPABASE_ANON_KEY` boleh terbaca browser.
- `SUPABASE_SERVICE_ROLE_KEY` hanya boleh dipakai di server.
- Jangan pernah memberi prefix `NEXT_PUBLIC_` pada service role key.
- `.env.local` tidak boleh di-commit.

## Menjalankan Lokal

Pastikan Node.js 20+ sudah terpasang.

```bash
npm install
npm run dev
```

Buka:

```text
http://localhost:3000
```

Command lain:

```bash
npm run lint
npx vitest run
npm run build
```

## Database dan Supabase

Supabase menyimpan data utama aplikasi:

- `profiles`
- `exams`
- `questions`
- `options`
- `student_sessions`
- `student_answers`
- `seb_quit_codes`

File SQL dan migrasi manual yang relevan ada di root project:

```text
database_migration.sql
supabase_migration.sql
supabase_migrations.sql
migration_anticheat.sql
migration_seb_exam_scoped_quit_codes.sql
phase7_security_hardening.sql
migration_teacher_registration.sql
add_proctor_pin.sql
```

Dokumen rancangan awal ada di folder `../docs`:

```text
../docs/supabase_schema.md
../docs/rls_policy.md
../docs/technical_architecture.md
```

Sebelum production, pastikan schema Supabase sudah selaras dengan kode terbaru, terutama kolom:

- `exams.proctor_pin`
- `exams.allowed_extensions`
- `exams.acak_soal`
- `exams.acak_opsi`
- `questions.jenis_soal`
- `questions.allowed_extensions`
- `questions.terikat_sebelumnya`
- `student_sessions.infraction_count`
- `student_answers.jawaban_json`
- `student_answers.nilai_diperoleh`
- `seb_quit_codes.is_used`
- `seb_quit_codes.used_at`
- `seb_quit_codes.exam_id`
- `seb_quit_codes.is_active`
- `seb_quit_codes.expires_at`
- `seb_quit_codes.revoked_at`
- `seb_quit_code_usages`
- `security_rate_limits`
- `security_audit_events`
- `profiles.status`
- `profiles.phone`
- `profiles.institution`
- `profiles.subject`
- `profiles.approved_by`
- `profiles.approved_at`
- `profiles.rejected_at`
- `profiles.suspended_at`

## Keamanan Data

Prinsip keamanan utama:

- Admin dan guru memakai Supabase Auth.
- Siswa tidak diberi akses langsung ke tabel Supabase.
- Flow siswa melewati server action atau route handler.
- Token ujian, kunci jawaban, dan kode pengawas tidak boleh dikirim ke browser siswa.
- Opsi jawaban untuk siswa harus dikirim tanpa `is_correct`.
- Service role hanya dipakai di server.
- Live monitoring dan hasil ujian hanya untuk admin/guru yang berwenang.

## Struktur Folder

```text
src/
  app/
    (auth)/              Login, register guru, dan pending approval
    (student)/           Login siswa, CBT, selesai ujian
    admin/               Dashboard admin
    teacher/             Dashboard guru
    actions/             Server actions lintas modul
    api/                 Route handler API
    seb-quit/            Halaman input Kode Keluar SEB
  components/
    admin/               Komponen khusus admin
    exam/                Form dan daftar ujian
    extensions/          Alat bantu ujian
    layout/              Dashboard layout dan CBT layout
    monitor/             Monitoring dan hasil
    question/            Form soal dan importer
    student/             Shell CBT, timer, anti-cheat
    ui/                  Komponen UI dasar
  lib/
    importers/           Parser DOCX, PDF, CSV
    services/            Export Excel/CSV
    supabase/            Browser, server, middleware client
    auth.ts              Helper auth aktif
    scoring.ts           Perhitungan nilai
    prng.ts              Shuffle deterministik
  schemas/
    index.ts             Validasi Zod
  types/
    index.ts             Tipe TypeScript utama
```

## Catatan Maintenance

Alur update normal:

```bash
git status
npm run lint
npm run build
git add .
git commit -m "Deskripsi perubahan"
git push
```

Setelah push, Vercel akan membuat deployment baru secara otomatis jika repository sudah terhubung.

Untuk perubahan database:

1. Buat SQL migration yang jelas.
2. Jalankan di Supabase SQL Editor.
3. Baru deploy kode yang bergantung pada schema tersebut.

Untuk perubahan SEB:

1. Update generator di `/api/seb/generate`.
2. Deploy ke Vercel.
3. Download ulang file `.seb` dari domain resmi.
4. Tes langsung di perangkat Windows dengan SEB.
