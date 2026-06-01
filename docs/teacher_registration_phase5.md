# Teacher Registration Phase 5 - Admin Approval UI

Tanggal: 2026-06-02

## Tujuan

Phase 5 memberi admin halaman operasional untuk meninjau dan mengelola akun guru hasil registrasi.

## Implementasi

File:

```text
src/app/admin/teachers/page.tsx
src/app/actions/teachers.ts
src/components/admin/TeacherApprovalTable.tsx
src/components/layout/dashboard-layout.tsx
src/components/dashboard/OperationalDashboard.tsx
```

## Fitur

### Halaman Approval Guru

Route:

```text
/admin/teachers
```

Halaman ini hanya dapat diakses admin active.

Fitur UI:

- ringkasan jumlah guru total, pending, aktif, ditolak, dan suspend;
- tab filter status;
- pencarian nama, email, nomor kontak, instansi, dan mapel;
- tabel guru dengan email dari Supabase Auth;
- aksi status per baris.

### Aksi Status

Aksi yang tersedia:

```text
pending    -> approve, reject
active     -> suspend
rejected   -> reactivate
suspended  -> reactivate
```

Perubahan status:

```text
approve/reactivate -> status active, approved_by, approved_at
reject             -> status rejected, rejected_at
suspend            -> status suspended, suspended_at
```

Action tidak menerima role/status bebas dari client. Client hanya mengirim `teacher_id` dan `action`; server menentukan patch final.

### Audit Log

Event:

```text
teacher_status_updated
```

Metadata:

```text
teacher_id
previous_status
next_status
action
```

Audit log memakai helper Phase 7 dan tetap fail-open jika tabel audit belum tersedia.

## Navigasi

Admin sidebar sekarang punya menu:

```text
Guru -> /admin/teachers
```

Dashboard admin juga punya shortcut `Approval Guru`.

## Keamanan

- Server action memanggil `requireActiveAdmin`.
- Hanya profile role `teacher` yang bisa diubah.
- Update tetap tunduk pada RLS admin active dari `migration_teacher_registration.sql`.
- Teacher tidak dapat approve dirinya sendiri karena route/action mensyaratkan role admin active.

## Batasan Phase 5

- Belum ada modal konfirmasi aksi status.
- Belum ada catatan alasan reject/suspend.
- Belum ada email notification ke guru.

Hal-hal tersebut bisa masuk backlog setelah flow approval utama stabil.

## Acceptance

- Admin active bisa membuka `/admin/teachers`.
- Admin bisa approve guru pending.
- Admin bisa reject guru pending.
- Admin bisa suspend guru active.
- Admin bisa reactivate guru rejected/suspended.
- Teacher tidak bisa mengakses halaman approval.
- Filter/search status guru bekerja.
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
- Build production pass dan route `/admin/teachers` terdaftar.

Catatan:

- Build masih menampilkan warning Next.js terkait workspace root lockfile dan konvensi `middleware`; warning ini berada di luar scope registrasi guru Phase 5.
