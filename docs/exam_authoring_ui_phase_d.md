# Exam Authoring UI Phase D - Shared Refactor dan Konsistensi

Tanggal eksekusi: 02 Jun 2026

## Scope

Phase D merapikan struktur internal form authoring setelah Phase A, B, dan C memperbaiki tampilan utama.

Target utama:

- `src/components/exam/ExamForm.tsx`
- `src/components/question/QuestionForm.tsx`

## Perubahan

### ExamForm

- Return utama dibuat lebih ringkas.
- Hidden input dipindah ke `ExamHiddenFields`.
- Kolom utama dipindah ke `ExamMainColumn`.
- Section form dipisah menjadi:
  - `ExamIdentitySection`
  - `ExamScheduleSection`
  - `ExamSecuritySection`
  - `ExamExtensionsSection`
- Panel kanan dipisah menjadi `ExamSummaryPanel`.
- Komponen kecil reusable ditambahkan untuk judul section, tipe ujian, preset durasi, datetime field, dan durasi field.

### QuestionForm

- Return utama dibuat lebih ringkas.
- Kolom utama dipindah ke `QuestionMainColumn`.
- Section form dipisah menjadi:
  - `QuestionFormatSection`
  - `QuestionContentSection`
  - `AnswerOptionsSection`
  - `QuestionAdvancedSection`
- Panel kanan dipisah menjadi `QuestionSidePanel`.
- Validation dan guide dipisah menjadi `ValidationHints` dan `QuestionGuidePanel`.

## Perilaku Yang Dipertahankan

- `ExamForm` tetap memakai `useActionState`, `createExam`, dan `updateExam`.
- Nama field form ujian tetap sama, termasuk hidden field untuk tipe ujian, waktu, pengacakan, dan ekstensi.
- `QuestionForm` tetap memakai `createQuestion`, `updateQuestion`, payload JSON yang sama, serta redirect ke daftar soal.
- Mode edit soal tetap mengunci jenis soal.
- Mode ekstensi per soal dan ujian tetap memakai representasi data yang sama.

## Acceptance

- Admin dan teacher tetap memakai layout form yang sama.
- Refactor tidak mengubah route, payload, atau server action.
- Kode lebih mudah dirawat karena section besar tidak lagi bercampur di satu return panjang.
