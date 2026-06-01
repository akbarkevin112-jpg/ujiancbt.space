# Teacher Registration Phase 2 - Register UI

Tanggal: 2026-06-02

## Tujuan

Phase 2 menyiapkan permukaan registrasi guru yang rapi dan konsisten dengan Portal Ujian CBT, tanpa membuat akun sungguhan dulu. Submit server, validasi backend, dan pembuatan profile `pending` masuk Phase 3.

## Implementasi

### Halaman `/register`

File:

```text
src/app/(auth)/register/page.tsx
src/app/(auth)/register/register-form.tsx
```

Halaman registrasi berisi:

- ringkasan alur approval guru;
- form data guru;
- field yang sudah disiapkan untuk server action Phase 3;
- success state sementara yang menjelaskan bahwa backend submit akan diaktifkan pada Phase 3;
- link kembali ke `/login`.

Field form:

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

### Link dari Login

File:

```text
src/app/(auth)/login/page.tsx
```

Halaman login sekarang menampilkan link `Daftar sebagai guru` menuju `/register`, sehingga calon guru punya entry point yang jelas.

## Batasan Phase 2

- Form belum membuat akun Supabase Auth.
- Form belum menulis ke tabel `profiles`.
- Belum ada pending approval gate.
- Belum ada halaman admin approval.

Semua batasan tersebut sengaja ditunda agar registrasi tidak aktif sebelum server action dan gate approval siap.

## Acceptance

- `/register` tersedia.
- UI form registrasi guru siap dipakai.
- Link dari `/login` tersedia.
- User memahami bahwa akun guru harus menunggu approval admin.
- Build, lint, typecheck, dan test harus pass sebelum Phase 2 dianggap selesai.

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
- Build production pass dan route `/register` terdaftar.

Catatan:

- Build masih menampilkan warning Next.js terkait workspace root lockfile dan konvensi `middleware`; warning ini sudah ada di luar scope registrasi guru Phase 2.
