# Teacher Registration Phase 6 - Verification

Tanggal: 2026-06-02

## Tujuan

Phase 6 memverifikasi rangkaian registrasi guru dari Phase 0 sampai Phase 5:

- register guru menghasilkan profile `pending`;
- pending gate mencegah akses dashboard;
- admin approval dapat mengaktifkan guru;
- rejected/suspended tetap tertahan dari dashboard;
- dokumentasi operasional sudah diperbarui.

## Verifikasi Database Smoke

Smoke test dijalankan terhadap Supabase dari `.env.local` memakai service role server-side.

Skenario:

```text
1. Buat Supabase Auth user sementara.
2. Insert profile role teacher status pending.
3. Verifikasi profile pending.
4. Update status ke active.
5. Verifikasi profile active.
6. Update status ke rejected.
7. Verifikasi profile rejected.
8. Update status ke suspended.
9. Verifikasi profile suspended.
10. Hapus profile dan Auth user sementara.
```

Hasil:

```text
Teacher registration DB smoke passed: pending -> active -> rejected -> suspended
Smoke test cleanup complete
```

Catatan:

- Test ini tidak meninggalkan user/profile test.
- Test ini memverifikasi schema/migration inti registrasi guru sudah kompatibel dengan database target.
- Test ini bukan pengganti manual QA penuh melalui browser dengan akun admin sungguhan.

## Verifikasi Kode

Perintah yang dijalankan:

```text
npm run lint
npx tsc --noEmit
npx vitest run
npm run build
```

Status:

- Lint: pass.
- Typecheck: pass.
- Vitest: pass, 3 file dan 23 test.
- Production build: pass, route `/register`, `/pending-approval`, dan `/admin/teachers` terdaftar.

## Verifikasi Flow Berdasarkan Kode

### Register Pending

File:

```text
src/app/(auth)/actions.ts
src/schemas/index.ts
```

`registerTeacherAction`:

- memvalidasi input;
- membuat Auth user;
- membuat profile `role = teacher`;
- membuat profile `status = pending`;
- tidak menerima role/status dari client.

### Pending Gate

File:

```text
src/app/(auth)/pending-approval/page.tsx
src/lib/auth.ts
src/lib/supabase/middleware.ts
```

Profile non-active diarahkan ke `/pending-approval` dan tidak dapat membuka `/admin` atau `/teacher`.

### Admin Approval

File:

```text
src/app/admin/teachers/page.tsx
src/app/actions/teachers.ts
src/components/admin/TeacherApprovalTable.tsx
```

Admin active dapat mengubah status teacher:

```text
pending    -> active/rejected
active     -> suspended
rejected   -> active
suspended  -> active
```

### Rejected dan Suspended

Profile `rejected` dan `suspended` tetap dianggap non-active oleh `isProfileActive`, sehingga diarahkan ke `/pending-approval` dan tidak bisa masuk dashboard guru.

## README

README diperbarui untuk mencakup:

- registrasi guru public;
- route `/register`, `/pending-approval`, dan `/admin/teachers`;
- status profile guru;
- syarat keamanan role/status;
- migration `migration_teacher_registration.sql`;
- kolom profile approval.

## Residual Risk

- Manual QA browser dengan akun admin production tetap disarankan setelah deploy Vercel selesai.
- Email notification approval belum ada.
- Modal konfirmasi approve/reject/suspend belum ada.
- Alasan reject/suspend belum disimpan.
