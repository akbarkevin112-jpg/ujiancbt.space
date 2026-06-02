# Exam Authoring UI Phase C - Question Builder Workspace

Tanggal eksekusi: 02 Jun 2026

## Scope

Phase C memperbaiki pengalaman buat dan edit soal internal pada route admin dan teacher:

- `/teacher/exams/[id]/questions/create`
- `/admin/exams/[id]/questions/create`
- `/teacher/exams/[id]/questions/[qId]/edit`
- `/admin/exams/[id]/questions/[qId]/edit`

## Perubahan Utama

- `QuestionForm` dibuat menjadi workspace dua kolom.
- Kolom utama berisi pemilihan tipe soal, bobot, editor pertanyaan, upload gambar, opsi jawaban, dan advanced settings.
- Panel kanan dibuat sticky untuk ringkasan, preview cepat, validation hints, panduan tipe soal, tombol simpan, dan tombol batal.
- Pemilihan jenis soal diganti dari select panjang menjadi grid picker yang lebih cepat dibaca.
- Opsi jawaban PG, ganda kompleks, benar/salah, isian singkat, dan menjodohkan dibuat lebih dense agar cocok pada layar laptop.
- Rangkaian soal dan ekstensi per-soal dipindahkan ke advanced collapsible agar form utama lebih fokus.
- Halaman create/edit soal admin dan teacher kini memakai `DashboardLayout`, role guard, dan `ExamNav` agar konsisten dengan halaman kelola soal.

## Perilaku Yang Dipertahankan

- Submit tetap memakai `createQuestion` dan `updateQuestion`.
- Struktur payload tetap mengirim `teks_soal`, `gambar`, `bobot`, `jenis_soal`, `terikat_sebelumnya`, `options`, dan `allowed_extensions`.
- Edit soal tetap mengunci perubahan `jenis_soal`.
- Mode ekstensi tetap mengikuti aturan lama:
  - `inherit` mengirim `allowed_extensions: null`
  - `none` mengirim array kosong
  - `custom` mengirim daftar ekstensi terpilih
- Upload gambar tetap melewati `/api/upload/image` dengan batas ukuran 2MB.

## Acceptance

- Pada desktop 1366x768, tipe soal, bobot, editor pertanyaan, dan sebagian opsi awal dapat terlihat tanpa form terasa memanjang ekstrem.
- Tombol simpan dan batal tersedia di panel kanan, tidak terkubur di bawah form.
- Guru mendapat sinyal cepat soal sudah siap atau masih kurang melalui validation hints.
- Advanced settings tidak mengganggu pekerjaan utama membuat soal.

## Risiko Lanjutan

- Phase D masih bisa memecah `QuestionForm` menjadi subkomponen file terpisah jika kode perlu dibuat lebih mudah dirawat.
- Live preview saat ini masih berupa preview ringkas, belum menjadi rendering persis seperti tampilan siswa.
