# Audit Current CBT - Phase 0

Tanggal audit: 2026-06-01

Dokumen ini adalah baseline sebelum eksekusi Phase 1. Fokus audit: build/lint, route dan action siswa, data sensitif ke client, serta peta file utama admin/guru/siswa.

## Ringkasan Status

| ID | Task | Status | Catatan |
|---|---|---|---|
| A0.1 | Jalankan `npm run build` | Pass | Production build lolos. Ada 2 warning Next.js. |
| A0.2 | Jalankan `npm run lint` | Pass with warnings | Tidak ada error. Ada 3 warning ESLint. |
| A0.3 | Audit route/action siswa | Done | Flow login, payload, autosave, submit, exit, proctor pin sudah dipetakan. |
| A0.4 | Audit data sensitif ke client | Done | Payload siswa aman untuk `token` dan `is_correct`, tetapi ada risiko brute force pada verifikasi kode. |
| A0.5 | Catat file dashboard utama | Done | File admin, guru, monitor, result, import, dan SEB sudah dipetakan. |

## Hasil Build

Command:

```bash
npm run build
```

Hasil:

- Build production berhasil.
- TypeScript berhasil.
- Static generation berhasil untuk 22 page.
- Route legacy `/exam/[sessionId]/verify-exit` masih ikut ter-build sebagai dynamic route.

Warning:

1. Next.js mendeteksi multiple lockfiles dan memilih root `C:\Users\akbar\package-lock.json`, bukan root project `portal-ujian`.
2. File convention `middleware.ts` deprecated di Next.js 16, disarankan migrasi ke `proxy`.

Catatan:

- Warning ini belum memblokir build.
- Perlu dirapikan sebelum deployment jangka panjang agar root Turbopack tidak ambigu.

## Hasil Lint

Command:

```bash
npm run lint
```

Hasil:

- 0 error.
- 3 warning.

Warning:

| File | Line | Warning |
|---|---:|---|
| `src/app/(student)/exam/[sessionId]/exit/page.tsx` | 19 | `exitError` dibuat tapi tidak dipakai. |
| `src/components/student/AntiCheatGuard.tsx` | 126 | `useEffect` missing dependency `onInfraction`. |
| `src/components/student/ExtensionPanel.tsx` | 96 | `useEffect` missing dependency `handleMouseMove`. |

Prioritas:

- `exitError` cocok dibereskan di Phase 1 saat cleanup `exit_code`.
- Warning hook cocok dibereskan di Phase 2 karena menyentuh stabilitas anti-cheat dan extension panel.

## Flow Siswa Saat Ini

### 1. Login Ujian

File:

- `src/app/(student)/exam/page.tsx`
- `src/app/(student)/exam/student-login-form.tsx`
- `src/app/(student)/actions.ts`

Flow:

1. Siswa mengisi nama, kelas, dan token.
2. `studentLoginAction` validasi input via `studentLoginSchema`.
3. Server mencari ujian berdasarkan `token` menggunakan `createServiceClient`.
4. Server validasi waktu mulai dan selesai.
5. Server mencari session dengan kombinasi `exam_id`, `nama`, dan `kelas`.
6. Jika session final, login ditolak.
7. Jika session aktif, siswa resume.
8. Jika belum ada session, dibuat status `login`.
9. Siswa diarahkan ke `/exam/[sessionId]`.

Catatan risiko:

- `studentLoginAction` masih memakai `.select("*")` untuk exam. Ini masih server-only, tetapi lebih baik diganti select field minimum.
- Identitas siswa berbasis `nama + kelas + token`, belum ada nonce/device/session secret. Untuk CBT internal ini masih masuk MVP, tapi perlu diperhatikan untuk impersonation antar siswa dengan nama/kelas sama.

### 2. Ambil Payload Ujian

File:

- `src/app/(student)/exam/[sessionId]/page.tsx`
- `src/app/(student)/exam/[sessionId]/actions.ts`
- `src/components/student/ExamShell.tsx`

Flow:

1. Page memanggil `getExamPayload(sessionId)`.
2. Server mengambil `student_sessions`.
3. Jika status final, redirect ke `/exam/[sessionId]/exit`.
4. Server mengambil exam dengan field terbatas:
   `id`, `mapel`, `waktu_mulai`, `waktu_selesai`, `durasi_minimal_tombol_selesai`, `tipe_ujian`, `link_eksternal`, `allowed_extensions`, `acak_soal`, `acak_opsi`.
5. Server mengambil soal dan opsi tanpa `is_correct`.
6. Jika `acak_soal` aktif, soal diacak dengan seeded shuffle berbasis session.
7. Jika `acak_opsi` aktif, opsi diacak dengan seeded shuffle per soal.
8. Server mengambil jawaban tersimpan.
9. Jika status masih `login`, session diubah menjadi `in_progress`.
10. Client menerima payload untuk `ExamShell`.

Catatan positif:

- Payload exam siswa tidak membawa `token`.
- Payload exam siswa tidak membawa `proctor_pin`.
- Payload question option siswa tidak membawa `is_correct`.
- `SafeOption` sudah dibuat sebagai `Omit<Option, "is_correct">`.

Catatan risiko:

- `getExamPayload` mengambil session dengan `.select("*")`, lalu hanya sebagian dikirim. Ini tidak bocor ke client, tapi tetap lebih baik select field minimum.
- `SafeExam` hanya omit `token`, belum omit `proctor_pin`. Saat ini tidak dipakai langsung di `ExamPayload`, tetapi tipe ini rawan salah pakai nanti.

### 3. Autosave Jawaban

File:

- `src/components/student/ExamShell.tsx`
- `src/app/(student)/exam/[sessionId]/actions.ts`

Flow:

1. Saat jawaban berubah, client update state lokal.
2. Client memanggil `saveAnswer(session.id, questionId, payload)`.
3. Server memvalidasi session masih `login` atau `in_progress`.
4. Server memvalidasi waktu ujian belum habis.
5. Server membuat payload jawaban sesuai tipe soal.
6. Untuk non-essay, server mengambil opsi dengan `is_correct` untuk live scoring.
7. Server upsert ke `student_answers` dengan conflict `session_id,question_id`.

Catatan positif:

- `is_correct` hanya dibaca di server action.
- Client tidak menerima skor per jawaban dari `saveAnswer`.

Catatan risiko:

- Belum ada indikator autosave sukses/gagal di UI siswa.
- Tidak ada retry queue jika koneksi putus.
- `saveAnswer` belum memvalidasi bahwa `questionId` benar-benar milik `session.exam_id` sebelum upsert.
- `saveAnswer` menerima `sessionId` dari client. Ini wajar untuk server action, tapi lebih kuat jika ada session guard tambahan.

### 4. Submit Ujian

File:

- `src/components/student/ExamShell.tsx`
- `src/app/(student)/exam/[sessionId]/actions.ts`
- `src/app/(student)/exam/[sessionId]/exit/page.tsx`

Flow:

1. Client menekan `Kumpulkan`, atau timer memanggil submit otomatis.
2. Server validasi session.
3. Jika session sudah final, redirect ke halaman exit.
4. Jika submit manual, server cek durasi minimal.
5. Server mengambil semua soal, opsi dengan `is_correct`, dan jawaban siswa.
6. Server menghitung skor.
7. Server update `student_sessions.status`, `waktu_selesai_pengerjaan`, dan `score`.
8. Client diarahkan ke `/exam/[sessionId]/exit`.

Catatan positif:

- Skoring final terjadi di server.
- Status final mencegah submit ulang mengubah alur.

Catatan risiko:

- Submit internal mengandalkan state `answeredSet` di client untuk wajib isi semua soal. Server belum memblokir submit jika masih ada soal kosong.
- Halaman exit menampilkan skor siswa untuk ujian internal. Ini perlu keputusan produk: langsung tampil atau hanya guru/admin yang lihat.

### 5. Exit dan SEB Quit

File:

- `src/app/(student)/exam/[sessionId]/exit/page.tsx`
- `src/app/(student)/exam/[sessionId]/verify-exit/route.ts`
- `src/app/seb-quit/page.tsx`
- `src/app/api/seb/verify-quit/route.ts`
- `src/app/api/seb/quit-trigger/route.ts`
- `src/app/api/seb/generate/route.ts`

Flow current:

1. Setelah submit, siswa masuk `/exam/[sessionId]/exit`.
2. Halaman exit memberi tombol ke `/seb-quit`.
3. `/seb-quit` meminta kode SEB.
4. `/api/seb/verify-quit` memvalidasi `seb_quit_codes.code` yang belum dipakai.
5. Jika valid, kode ditandai `is_used=true`.
6. SEB quit URL mengarah ke `/api/seb/quit-trigger`.

Temuan penting:

- Route legacy `/exam/[sessionId]/verify-exit` masih ada dan membaca `exit_code`.
- Tipe `Exam` sudah tidak mendefinisikan `exit_code`.
- Halaman exit sudah memakai flow SEB quit baru, tetapi metadata dan variable `exitError` masih sisa flow lama.
- `api/seb/verify-quit` belum punya auth, rate limit, atau attempt throttle. Karena kode satu kali pakai, ini masih fungsional, tetapi brute force tetap risiko.

## Audit Data Sensitif Ke Client

| Data | Status | Catatan |
|---|---|---|
| `token` | Tidak dikirim ke payload siswa | Login memakai token server-side. Admin/guru memang melihat token di dashboard. |
| `proctor_pin` | Tidak dikirim ke payload siswa | Dipakai server action `verifyProctorPin`, return boolean saja. |
| `is_correct` | Tidak dikirim ke payload soal siswa | Dibaca di server untuk autoscore dan submit. |
| `seb_quit_codes` | Tidak dikirim ke siswa kecuali input code | Admin/guru kelola via `SebCodesManager`, perlu RLS ketat. |
| `exit_code` | Legacy risk | Masih dibaca oleh route lama `/verify-exit`. |
| `score` | Dikirim di halaman exit | Bukan rahasia teknis, tapi perlu keputusan kebijakan ujian. |

Kesimpulan:

- Payload siswa sudah cukup aman untuk kunci jawaban.
- Risiko terbesar Phase 0 bukan kebocoran langsung, melainkan route legacy, minim rate limiting, dan server-side validation yang belum lengkap.

## Peta Dashboard Dan Komponen Utama

### Layout dan Auth

- `src/components/layout/dashboard-layout.tsx`
- `src/components/layout/cbt-layout.tsx`
- `src/lib/auth.ts`
- `src/lib/supabase/middleware.ts`
- `src/middleware.ts`

Catatan:

- `/admin` dan `/teacher` dilindungi middleware.
- Role tetap dicek ulang di page admin/guru.
- `middleware.ts` perlu migrasi ke `proxy` karena warning Next.js 16.

### Admin/Guru Home

- `src/app/admin/page.tsx`
- `src/app/teacher/page.tsx`

Catatan:

- Dashboard home masih sangat sederhana: welcome card dan link kelola ujian.
- Cocok masuk Phase 3 untuk operational dashboard: ujian aktif, shortcut, statistik, dan status sistem.

### Ujian

- `src/app/admin/exams/page.tsx`
- `src/app/teacher/exams/page.tsx`
- `src/components/exam/ExamList.tsx`
- `src/components/exam/ExamForm.tsx`
- `src/app/actions/exam.ts`

Catatan:

- `ExamList` menampilkan token masuk dan kode pengawas.
- `ExamForm` sudah punya field token dan proctor pin.
- Clone bank soal masih memakai default `proctor_pin: '123456'`; ini perlu diperbaiki di fase berikutnya.

### Soal dan Import

- `src/components/question/QuestionList.tsx`
- `src/components/question/QuestionForm.tsx`
- `src/components/question/UnifiedImporter.tsx`
- `src/app/actions/import.ts`
- `src/app/actions/parseWord.ts`
- `src/app/actions/parsePdf.ts`

Catatan:

- Importer sudah punya preview dan validasi error.
- PDF perlu tetap diberi label eksperimental dan guard timeout/progress.

### Monitoring dan Hasil

- `src/app/actions/monitor.ts`
- `src/components/monitor/MonitorTable.tsx`
- `src/components/monitor/LiveRankingBoard.tsx`
- `src/components/monitor/ResultsTable.tsx`
- `src/app/actions/results.ts`

Catatan:

- Monitoring memakai service client setelah akses exam divalidasi lewat client RLS.
- Realtime `student_answers` saat ini bisa over-count `answered_count` karena update jawaban menaikkan counter tanpa mengetahui state sebelumnya.
- Ada manual refresh untuk mengambil data absolut.

### SEB

- `src/components/admin/SebCodesManager.tsx`
- `src/app/admin/seb-codes/page.tsx`
- `src/app/teacher/seb-codes/page.tsx`
- `src/app/api/seb/generate/route.ts`
- `src/app/api/seb/verify-quit/route.ts`
- `src/app/api/seb/quit-trigger/route.ts`

Catatan:

- `.seb` memakai origin request, start URL `/exam`, quit URL `/api/seb/quit-trigger`.
- `SebCodesManager` dipakai admin dan guru.
- Perlu audit RLS untuk `seb_quit_codes`, karena operasi list/insert/delete dilakukan dari client Supabase.

## Audit Database Dan RLS Dari Repo

File SQL yang ditemukan:

- `database_migration.sql`
- `supabase_migration.sql`
- `supabase_migrations.sql`
- `add_proctor_pin.sql`
- `migration_anticheat.sql`

Temuan dari pencarian repo:

- Ada migration untuk `proctor_pin`.
- Ada migration untuk `infraction_count`.
- Tidak ditemukan definisi policy/RLS eksplisit pada file SQL lokal dari pencarian keyword `policy`, `enable row level`, atau `create policy`.

Batasan audit:

- Audit ini membaca file repo lokal, belum mengecek konfigurasi Supabase remote secara langsung.
- Karena beberapa operasi penting memakai anon client di browser, RLS remote wajib dicek sebelum produksi serius.

## Temuan Prioritas

### P0 - Harus Masuk Phase 1/2

1. Hapus route legacy `src/app/(student)/exam/[sessionId]/verify-exit/route.ts`.
2. Bersihkan sisa `exit_code` dan `exitError`.
3. Pastikan tidak ada schema DB/route yang masih mengandalkan `exit_code`.
4. Tambahkan server-side validation pada `saveAnswer` agar `questionId` harus milik exam dari session.
5. Tambahkan server-side validation pada submit internal agar tidak bisa submit manual jika soal wajib belum lengkap.
6. Audit RLS remote untuk `seb_quit_codes`, `student_sessions`, dan `student_answers`.

### P1 - Stabilitas Operasional

1. Tambahkan autosave status di UI siswa.
2. Tambahkan retry/error handling autosave.
3. Perbaiki warning hook di `AntiCheatGuard` dan `ExtensionPanel`.
4. Perbaiki over-count realtime `answered_count` dengan refresh/debounce atau query absolut.
5. Ganti `.select("*")` di action siswa menjadi field minimum.
6. Ganti default clone `proctor_pin: '123456'` menjadi generated code unik.

### P2 - Polish Dan Dokumentasi

1. Perbaiki warning Next.js multiple lockfile dengan `turbopack.root` atau bersihkan lockfile luar project.
2. Migrasi `middleware.ts` ke convention `proxy`.
3. Putuskan kebijakan tampil skor ke siswa setelah submit.
4. Tambahkan SOP SEB singkat di dashboard.
5. Rapikan teks yang terindikasi encoding/mojibake di beberapa output UI.

## Rekomendasi Eksekusi Berikutnya

Urutan paling aman:

1. Phase 1: cleanup `exit_code` legacy.
2. Phase 2 awal: validasi server-side `saveAnswer` dan `submitExam`.
3. Phase 2 lanjut: autosave indicator dan error state.
4. Phase 3: dashboard home admin/guru.
5. Phase 4: monitoring answered_count dan filter.

## Keputusan Yang Perlu Dipilih Owner

1. Apakah skor boleh langsung tampil ke siswa setelah submit?
2. Apakah login siswa berbasis `nama + kelas + token` sudah cukup untuk tahap sekolah internal?
3. Apakah guru boleh mengelola semua kode SEB global, atau kode SEB harus per ujian/per guru?

