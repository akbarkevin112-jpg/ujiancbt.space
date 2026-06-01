# Exam Authoring UI Phase A - Exam Setup Workspace

Tanggal: 2026-06-02

## Tujuan

Phase A memperbaiki halaman setup ujian agar lebih fit-to-screen, konsisten dengan dashboard, dan lebih cepat dipakai guru/admin saat membuat atau mengedit ujian.

## Scope

Halaman yang terkena:

```text
/teacher/exams/create
/admin/exams/create
/teacher/exams/[id]/edit
/admin/exams/[id]/edit
```

File utama:

```text
src/components/exam/ExamForm.tsx
src/app/teacher/exams/create/page.tsx
src/app/admin/exams/create/page.tsx
src/app/teacher/exams/[id]/edit/page.tsx
src/app/admin/exams/[id]/edit/page.tsx
```

Edit page ikut dirapikan karena memakai `ExamForm` yang sama. Tanpa wrapper full-width, layout 2 kolom baru dapat terjepit oleh `max-w-3xl` lama.

## Perubahan UI

### Dashboard Layout

Create/edit exam admin dan guru sekarang memakai `DashboardLayout`, sehingga sidebar, topbar, breadcrumb, dan theme toggle konsisten dengan halaman dashboard lain.

### Form Workspace 2 Kolom

`ExamForm` diubah dari form vertikal sempit menjadi workspace:

```text
Left  -> identitas ujian, jadwal, akses/keamanan, ekstensi
Right -> sticky setup summary dan action
```

Pada mobile, layout turun menjadi satu kolom.

### Sticky Setup Summary

Panel kanan menampilkan:

- mode ujian;
- token;
- kode pengawas;
- waktu mulai;
- waktu selesai;
- durasi;
- jumlah ekstensi aktif;
- status acak soal/opsi;
- warning field yang belum lengkap;
- tombol submit dan batal.

Tombol submit dinaikkan agar tetap terlihat pada viewport desktop 1366x768.

### Segmented Mode

Tipe ujian memakai segmented control:

```text
Internal
External
```

Payload tetap memakai hidden input `tipe_ujian`, jadi server action existing tidak berubah.

### Preset Durasi

Preset cepat:

```text
60 m
90 m
120 m
180 m
```

Memilih preset tetap memperbarui `waktu_selesai` jika `waktu_mulai` sudah ada.

### Toggle Compact

Pengacakan soal dan opsi dibuat sebagai toggle compact:

```text
Acak Soal
Acak Opsi
```

Payload tetap memakai hidden input `acak_soal` dan `acak_opsi`.

### Ekstensi Collapsible

Bagian ekstensi sekarang collapsible. Nilai ekstensi selalu dikirim lewat hidden input dari state `selectedExtensions`, sehingga submit tetap aman meskipun panel ekstensi tertutup.

## Behavior yang Dipertahankan

- `createExam` dan `updateExam` tidak diubah.
- Nama field form tetap kompatibel.
- Token dan kode pengawas tetap bisa di-generate.
- Internal/external flow tetap sama.
- Allowed extensions tetap terkirim sebagai `allowed_extensions`.
- Redirect setelah create/update tetap mengikuti action existing.

## Visual Smoke Test

Smoke test lokal dilakukan dengan akun guru sementara yang dibuat lewat Supabase service role, login ke dev server, lalu akun/profile test dibersihkan.

Desktop:

```text
Viewport: 1366x768
Route: /teacher/exams/create
Hasil: submit visible, summary visible, no horizontal overflow
```

Mobile:

```text
Viewport: 390x844
Route: /teacher/exams/create
Hasil: form renders, submit exists, no horizontal overflow
```

## Verifikasi

Perintah wajib:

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
- Build production pass.

Catatan:

- Build pertama sempat terkena lock artifact `.next` Windows/OneDrive (`EPERM unlink`). Folder `.next` repo dibersihkan dan build ulang berhasil.
- Warning Next.js terkait workspace root lockfile dan konvensi `middleware` masih muncul seperti sebelumnya dan berada di luar scope Phase A.
