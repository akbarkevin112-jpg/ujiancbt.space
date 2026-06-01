# Teacher Registration Phase 1 - Database dan RLS

Tanggal: 2026-06-01

## Tujuan

Menyiapkan fondasi database dan RLS untuk registrasi guru berbasis approval admin.

Phase ini belum membuat UI register atau admin approval. Fokusnya:

1. Menambah status akun di `profiles`.
2. Menambah metadata guru.
3. Memastikan akun lama tetap aktif.
4. Memastikan teacher non-active tidak bisa mengakses data operasional melalui RLS.

## File Migration

```text
migration_teacher_registration.sql
```

Jalankan setelah:

```text
phase7_security_hardening.sql
```

## Perubahan Schema

Kolom baru di `public.profiles`:

```text
status
phone
institution
subject
approved_by
approved_at
rejected_at
suspended_at
```

Status valid:

```text
pending
active
rejected
suspended
```

Default `status = active` dipakai agar user admin/guru lama tidak terkunci setelah migration dijalankan.

## Index

Migration menambahkan:

```text
profiles(role, status, created_at desc)
profiles(status, created_at desc)
```

Tujuannya agar halaman admin approval nanti bisa memfilter pending/active/rejected/suspended dengan cepat.

## Helper RLS

Migration memperbarui/menambah helper:

```text
current_user_role()
current_user_status()
is_admin()
is_active_teacher()
can_access_exam(exam_id)
```

Makna `is_admin()` setelah migration:

```text
role = admin dan status = active
```

Makna teacher aktif:

```text
role = teacher dan status = active
```

## Dampak RLS

Setelah migration:

- Admin active tetap bisa mengakses semua data operasional.
- Teacher active tetap bisa mengakses exam miliknya.
- Teacher pending/rejected/suspended tidak bisa membaca atau menulis exam/question/session/answer/kode SEB operasional.
- User tetap bisa membaca profil miliknya sendiri untuk kebutuhan redirect pending/unauthorized pada phase berikutnya.
- Client tidak bisa insert profile langsung; registrasi nanti harus melalui server action.

## Acceptance Criteria

| ID | Status | Catatan |
|---|---|---|
| TR1.1 | Done | `profiles.status` dan metadata guru disiapkan. |
| TR1.2 | Done | Constraint status valid ditambahkan. |
| TR1.3 | Done | Helper RLS memakai status active. |
| TR1.4 | Done | Index approval ditambahkan. |
| TR1.5 | Prepared | Audit table sudah ada dari Phase 7; event registrasi/approval akan dipakai di Phase 3/5. |

## Catatan Operasional

Jika setelah menjalankan migration ada akun lama yang tidak bisa login, cek:

```sql
select id, role, status, full_name
from public.profiles
order by created_at desc;
```

Pastikan admin/guru lama memiliki:

```text
status = active
```

Untuk memperbaiki manual:

```sql
update public.profiles
set status = 'active'
where status is null;
```

## Verifikasi Kode

Command yang dijalankan:

```bash
npm run lint
npx tsc --noEmit
npx vitest run
npm run build
```

Status diisi setelah verifikasi final Phase 1.

Hasil:

- `npm run lint`: pass
- `npx tsc --noEmit`: pass
- `npx vitest run`: pass, 23 tests
- `npm run build`: pass

Warning build yang masih ada:

- Next.js masih mendeteksi multiple lockfiles.
- Convention `middleware.ts` masih deprecated dan disarankan migrasi ke `proxy`.

Kedua warning tersebut tidak berasal dari Phase 1 dan tidak memblokir build.
