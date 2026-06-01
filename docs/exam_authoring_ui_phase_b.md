# Exam Authoring UI Phase B - Question Management Workspace

Tanggal: 2026-06-02

## Tujuan

Phase B memperbaiki halaman kelola soal agar lebih cepat dipakai untuk scanning soal, mengecek total bobot, mencari soal, dan mengakses aksi utama.

## Scope

Halaman yang terkena:

```text
/teacher/exams/[id]/questions
/admin/exams/[id]/questions
```

File utama:

```text
src/components/question/QuestionList.tsx
src/app/teacher/exams/[id]/questions/page.tsx
src/app/admin/exams/[id]/questions/page.tsx
```

## Perubahan UI

### Dashboard Layout

Halaman kelola soal admin dan guru sekarang memakai `DashboardLayout`, sehingga sidebar, topbar, breadcrumb, dan theme toggle konsisten dengan halaman dashboard lain.

### Stats Strip

Bagian atas menampilkan metrik ringkas:

```text
Total Soal
Total Bobot
Kunci Siap
Perlu Manual
```

Total bobot diberi warna:

```text
100  -> hijau
<100 -> amber
>100 -> merah
```

### Toolbar Compact

Toolbar baru berisi:

- search teks soal atau opsi;
- filter jenis soal;
- tombol `Set Total 100`;
- tombol `Import Soal`;
- tombol `Buat Soal`.

Toolbar dibuat sticky di area konten agar aksi tetap cepat dijangkau saat daftar soal panjang.

### Question Rows Compact

Daftar soal diubah dari kartu besar menjadi row-card compact:

- nomor soal;
- badge jenis soal;
- bobot;
- status kunci;
- status terikat;
- preview teks soal 2 baris;
- indikator gambar;
- aksi opsi, edit, hapus.

Opsi jawaban default tertutup dan bisa dibuka per soal agar halaman tidak terlalu panjang.

### Empty dan No Result State

Jika belum ada soal, halaman menampilkan CTA `Buat Soal` dan `Import Soal`.

Jika filter/search tidak menemukan hasil, halaman menampilkan state khusus agar user tahu filter perlu diubah.

## Behavior yang Dipertahankan

- `deleteQuestion` tetap dipakai untuk hapus soal.
- `autoDistributeScores` tetap dipakai untuk set total bobot 100.
- Link create, import, dan edit tetap mengikuti `basePath` admin/guru.
- Tidak ada perubahan schema, scoring, atau server action soal.

## Visual Smoke Test

Smoke test lokal dilakukan dengan akun guru sementara, ujian internal sementara, dan 3 soal sementara:

```text
1 pilihan ganda
1 ganda kompleks
1 essay
```

Data test dibersihkan setelah smoke test.

Desktop:

```text
Viewport: 1366x768
Route: /teacher/exams/[id]/questions
Hasil: stats visible, toolbar visible, 3 question cards visible, no horizontal overflow
```

Mobile:

```text
Viewport: 390x844
Route: /teacher/exams/[id]/questions
Hasil: page renders, create action exists, no horizontal overflow
```

## Verifikasi

Perintah:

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

- Warning Next.js terkait workspace root lockfile dan konvensi `middleware` masih muncul seperti sebelumnya dan berada di luar scope Phase B.
