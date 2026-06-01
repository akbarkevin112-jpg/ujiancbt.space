# Teacher Registration Phase 3 - Register Server Action

Tanggal: 2026-06-02

## Tujuan

Phase 3 mengaktifkan submit registrasi guru secara nyata. Calon guru dapat mengirim form `/register`, lalu sistem membuat akun Supabase Auth dan profile guru berstatus `pending`.

## Implementasi

File:

```text
src/app/(auth)/actions.ts
src/app/(auth)/register/register-form.tsx
src/schemas/index.ts
src/lib/supabase/middleware.ts
```

### Server Action

Action baru:

```text
registerTeacherAction
```

Perilaku:

- validasi input dengan `teacherRegistrationSchema`;
- rate-limit registrasi berdasarkan IP dan email;
- membuat Supabase Auth user dengan service role;
- membuat row `profiles` dengan `role = teacher` dan `status = pending`;
- mencatat audit event `teacher_registration_submitted`;
- jika profile gagal dibuat, auth user yang baru dibuat dihapus agar tidak menjadi orphan user.

### Field yang Diterima

```text
full_name
email
phone
institution
subject
password
confirm_password
agreement
```

Client tidak menerima field `role` atau `status`. Nilai ini selalu dipaksa oleh server:

```text
role = teacher
status = pending
```

### Rate Limit

Scope rate-limit:

```text
teacher_register_ip
teacher_register_email
```

Rate limit memakai helper Phase 7. Jika tabel `security_rate_limits` belum tersedia, helper bersifat fail-open dan menulis warning server.

### Audit Log

Event:

```text
teacher_registration_submitted
teacher_registration_failed
```

Audit log memakai helper Phase 7. Jika tabel `security_audit_events` belum tersedia, helper bersifat fail-open dan menulis warning server.

## Guard Minimal Non-Active User

Walaupun pending page penuh baru masuk Phase 4, Phase 3 menambahkan guard minimal agar akun `pending`, `rejected`, dan `suspended` tidak bisa langsung masuk dashboard.

Perilaku sementara:

- login akun non-active ditolak dengan pesan status;
- middleware memblokir akses `/admin` dan `/teacher` untuk profile non-active;
- `/register` ikut dianggap auth route sehingga user yang sudah login aktif diarahkan ke dashboard.

## Syarat Database

Migration berikut harus sudah dijalankan di Supabase agar registrasi penuh bekerja:

```text
migration_teacher_registration.sql
```

Tanpa `migration_teacher_registration.sql`, insert profile pending akan gagal karena kolom `status`, `phone`, `institution`, dan `subject` belum tersedia.

Migration berikut diperlukan agar rate-limit dan audit log tersimpan di database:

```text
phase7_security_hardening.sql
```

Jika `phase7_security_hardening.sql` belum dijalankan, helper rate-limit dan audit log tetap fail-open agar registrasi tidak putus, tetapi proteksi spam dan catatan audit belum persisten.

## Batasan Phase 3

- Belum ada halaman `/pending-approval` yang nyaman.
- Belum ada UI admin untuk approve/reject/suspend guru.
- Belum ada email notification ke admin atau calon guru.

Semua itu masuk Phase 4 dan Phase 5.

## Acceptance

- Registrasi guru membuat Auth user.
- Profile dibuat sebagai `teacher` dan `pending`.
- Client tidak bisa menentukan role/status.
- Non-active teacher tidak bisa masuk dashboard.
- Error validasi muncul di form.
- Build, lint, typecheck, dan test harus pass.

## Verifikasi

Perintah yang dijalankan:

```text
npm run lint
npx tsc --noEmit
npx vitest run
npm run build
```

Hasil:

- Lint pass.
- Typecheck pass.
- Test pass: 3 file, 23 test.
- Build production pass dan route `/register` tetap terdaftar.

Catatan:

- Build masih menampilkan warning Next.js terkait workspace root lockfile dan konvensi `middleware`; warning ini berada di luar scope registrasi guru Phase 3.
