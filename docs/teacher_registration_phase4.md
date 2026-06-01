# Teacher Registration Phase 4 - Pending Approval Gate

Tanggal: 2026-06-02

## Tujuan

Phase 4 membuat akun guru `pending`, `rejected`, dan `suspended` punya jalur status yang jelas tanpa bisa masuk ke dashboard operasional.

## Implementasi

File:

```text
src/app/(auth)/pending-approval/page.tsx
src/app/(auth)/actions.ts
src/lib/auth.ts
src/lib/supabase/middleware.ts
src/app/admin/page.tsx
src/app/teacher/page.tsx
```

## Perilaku Redirect

### Login

Setelah login berhasil:

```text
profile.status = active   -> /admin atau /teacher sesuai role
profile.status != active  -> /pending-approval
profile tidak ada         -> /unauthorized
```

Login tidak lagi memaksa logout akun non-active. Akun non-active tetap punya session agar halaman `/pending-approval` dapat menampilkan status dan identitas pengajuan.

### Route Protected

Route protected:

```text
/admin
/teacher
```

Jika user belum login, diarahkan ke `/login`.

Jika user login tetapi profile non-active, diarahkan ke `/pending-approval`.

Jika user login dan active tetapi role tidak cocok dengan route, diarahkan ke `/unauthorized`.

### Pending Approval Page

Route:

```text
/pending-approval
```

Halaman ini:

- mewajibkan user login;
- menampilkan status approval;
- menampilkan nama, email, instansi, dan mapel/bidang;
- menyediakan tombol logout;
- mengarahkan akun active kembali ke dashboard yang sesuai.

## Helper Auth

Helper baru:

```text
isProfileActive(profile)
getPostLoginPath(profile)
getProfileStatusDisplay(status)
```

Helper ini menjaga logika status tidak tersebar di banyak file.

## Batasan Phase 4

- Admin belum bisa approve/reject/suspend dari UI.
- Belum ada notifikasi email untuk approval.
- Pending page belum menampilkan riwayat keputusan admin.

Semua pengelolaan guru masuk Phase 5.

## Acceptance

- Teacher `pending` setelah login diarahkan ke `/pending-approval`.
- Teacher `pending` tidak bisa membuka `/teacher`.
- User active tidak tertahan di `/pending-approval`.
- User role salah tetap diarahkan ke `/unauthorized`.
- Pending page memiliki tombol logout.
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
- Build production pass dan route `/pending-approval` terdaftar.

Catatan:

- Build pertama sempat gagal karena artifact `.next` lama terkunci oleh Windows/OneDrive (`EPERM unlink`). Folder `.next` di dalam repo dibersihkan lalu build ulang pass.
- Build masih menampilkan warning Next.js terkait workspace root lockfile dan konvensi `middleware`; warning ini berada di luar scope registrasi guru Phase 4.
