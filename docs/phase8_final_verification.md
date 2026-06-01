# Phase 8 - Verifikasi Akhir CBT

Tanggal verifikasi: 2026-06-01

## Ringkasan

Phase 8 memverifikasi kondisi akhir Portal Ujian CBT setelah Phase 1-7, termasuk Phase 2B auto-submit guard, Phase 6B Kode Keluar SEB per ujian, Phase 7 database/security hardening, dan improvement export hasil.

## Status Acceptance Criteria

| ID | Task | Status | Catatan |
|---|---|---|---|
| V8.1 | Jalankan `npm run build` | Pass | Production build berhasil. |
| V8.2 | Jalankan `npm run lint` | Pass | Tidak ada lint error. |
| V8.3 | Test flow siswa internal | Partially automated | Scoring, submit server guard, autosave guard, dan halaman selesai diaudit dari kode; full browser test butuh token ujian aktif. |
| V8.4 | Test flow ujian external | Static verified | External shell dan submit route masih build-pass; full browser test butuh ujian external aktif. |
| V8.5 | Test monitoring | Static verified | Query monitoring dan status enum valid diaudit; full realtime test butuh sesi siswa aktif. |
| V8.6 | Test export | Static + build verified | Route export, service Excel, dan rekap score sudah build-pass; download langsung butuh sesi admin/guru aktif. |
| V8.7 | Test SEB manual | Pending perangkat nyata | Wajib diuji di Windows + Safe Exam Browser dari domain production. |
| V8.8 | Update README jika ada perubahan flow | Done | README diperbarui untuk auto-submit guard dan SQL Phase 7. |

## Command Yang Dijalankan

```bash
npm run lint
npx vitest run
npm run build
```

Hasil:

- Lint: pass
- Test: pass, 23 tests
- Build: pass

## Cakupan Test Otomatis Saat Ini

Test yang berjalan:

- Scoring berbagai bobot, soal kosong, isian singkat, dan nilai tersimpan.
- Import DOCX/PDF/CSV validation dan guard akses guru/admin.
- SEB quit verification:
  - kode ujian lain ditolak,
  - satu kode bisa dipakai banyak peserta dalam ujian yang sama,
  - sesi belum selesai ditolak.

## Audit Flow Siswa

### Login

- Login siswa tetap server action.
- Query exam untuk login sudah memakai field minimal: `id`, `waktu_mulai`, `waktu_selesai`.
- Token tidak dikirim ke payload siswa.
- Rate-limit login token aktif jika `phase7_security_hardening.sql` sudah dijalankan.

### Payload Ujian

- Payload soal siswa tidak mengambil `options.is_correct`.
- Payload exam siswa tidak membawa `token` atau `proctor_pin`.
- Session final diarahkan ke halaman selesai.

### Autosave dan Submit

- `saveAnswer` menolak session yang sudah final.
- `saveAnswer` memvalidasi soal harus milik exam pada session tersebut.
- Submit manual internal diblokir server jika belum semua soal terjawab.
- Saat waktu habis, client mengunci UI, memaksa debounce autosave terakhir flush, menunggu timeout pendek, lalu submit otomatis `time_expired`.

## Audit Monitoring dan Hasil

- Status valid tetap:
  - `login`
  - `in_progress`
  - `submitted`
  - `time_expired`
  - `exit_verified`
- Hasil ujian menghitung ulang score breakdown dari `student_answers` dan `scoring.ts`, bukan hanya angka score DB.
- Export XLSX memakai workbook multi-sheet: Ringkasan, Rekap Nilai, Analisis Soal, Detail Jawaban, dan Perlu Tinjau.

## Audit SEB

- Kode Keluar SEB berlaku per exam.
- Verifikasi kode memakai `sessionId + code`.
- Server mengambil `session.exam_id`, lalu mencocokkan kode aktif pada exam yang sama.
- Pemakaian dicatat di `seb_quit_code_usages`.
- Session berubah menjadi `exit_verified`.
- Kode tidak valid untuk session ujian lain.

## Catatan Belum Bisa Ditutup Otomatis

Beberapa acceptance criteria memang membutuhkan data/live environment:

1. Full browser flow siswa internal dengan token ujian aktif.
2. Full browser flow external dengan link external aktif.
3. Realtime monitoring saat beberapa siswa sedang mengerjakan.
4. Download CSV/XLSX dengan login admin/guru.
5. Tes Safe Exam Browser di Windows.

Untuk penutupan final sebelum ujian sungguhan, jalankan checklist manual di README pada domain production.

## Warning Build Yang Masih Ada

Build masih memberi warning Next.js:

1. Multiple lockfiles, sehingga Turbopack menebak workspace root dari `C:\Users\akbar\package-lock.json`.
2. Convention `middleware.ts` deprecated dan disarankan migrasi ke `proxy`.

Keduanya tidak memblokir build, tetapi layak masuk cleanup teknis berikutnya.

## Kesimpulan

Secara kode, Phase 8 pass untuk lint, test, dan production build. Flow utama sudah lebih siap dipakai untuk CBT internal, dengan catatan SEB dan browser flow live tetap harus dites langsung memakai data ujian aktif dan perangkat Windows.
