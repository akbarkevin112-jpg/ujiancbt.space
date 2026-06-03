# Plan: Upgrade Import Soal — Multi-Jenis + Gambar

> Tujuan: importer bisa membaca **berbagai jenis soal** (PG, ganda kompleks, essay,
> benar/salah, isian singkat, menjodohkan) sekaligus **gambar yang tertanam** di
> dokumen Word, lalu menyimpannya ke DB dengan jenis & gambar yang benar.
>
> Keputusan user: **bangun sekaligus (tipe + gambar)** dengan strategi
> **auto-deteksi + penanda eksplisit opsional** (`Tipe:`, kunci jamak, dsb).

---

## 1. Kondisi sekarang (temuan audit)

Alur: `file → server parse → preview (client) → importQuestionsFinal (server) → DB`.

- **Parser** `src/lib/importers/base-text-importer.ts` — regex baris:
  - soal `^(?:Nomor\s+)?(\d+)(?:\.|\))\s+(.*)`
  - opsi `^([a-e])(?:\.|\))\s+(.*)` (hanya a–e)
  - kunci `^(?:Kunci|Jawaban|Answer)\s*:\s*([a-e])` (satu huruf)
  - **bobot tidak pernah diparse** (selalu `null`), **tidak ada deteksi jenis**.
- **Word** `docx-importer.ts` → `mammoth.extractRawText()` → **gambar dibuang total**.
- **PDF** `pdf-importer.ts` → `pdf-parse` (teks saja).
- **Validasi** `validate-import.ts` → memaksa 2–5 opsi + tepat 1 kunci A–E → praktis
  **hanya pilihan ganda**. Opsi kosong-teks selalu dianggap error (padahal bisa jadi
  opsi gambar).
- **Finalisasi** `import.ts` → insert `teks_soal/bobot/order_num` + opsi
  `teks_pilihan/is_correct`. **Tidak set `jenis_soal`** (DB default `pilihan_ganda`),
  **tidak set `gambar`** baik di soal maupun opsi. Payload preview→final juga
  **membuang** field selain nomor/teks/opsi/kunci/bobot (UnifiedImporter baris ~57).

### Target sudah tersedia di app
- Enum `jenis_soal`: `pilihan_ganda | ganda_kompleks | essay | benar_salah | isian_singkat | menjodohkan`.
- Kolom `gambar` di tabel `questions` dan `options` (lihat `Option.gambar`, `Question.gambar`).
- Upload gambar sudah ada: `POST /api/upload/image` (service role, bucket publik
  `question-images`, maks 2 MB) → kembalikan public URL. **Ini akan dipakai ulang.**

---

## 2. Aturan format baru (auto-deteksi + penanda opsional)

Prinsip: guru menulis natural, sistem menebak. Penanda eksplisit hanya untuk kasus
ambigu / override.

### 2a. Penanda jenis (opsional, 1 baris setelah nomor soal)
```
1. Teks soal ...
Tipe: ganda_kompleks        ← opsional; sinonim diterima (lihat tabel)
```
Sinonim yang diterima (case-insensitive): `pg|pilihan ganda`, `gk|ganda kompleks|kompleks`,
`essay|uraian`, `bs|benar salah|true false`, `isian|isian singkat|jawaban singkat`,
`menjodohkan|matching|pasangkan`.

### 2b. Heuristik auto-deteksi (kalau `Tipe:` tidak ada)
Urutan cek (yang pertama cocok menang):
1. **Tidak ada opsi sama sekali** + ada `Jawaban:` berisi 1 kata/frasa pendek →
   `isian_singkat` (jawaban = kunci). Jika `Jawaban:` panjang/uraian atau tak ada →
   `essay`.
2. **Kunci jamak** (`Kunci: A, C` / `A C` / `A dan C`) → `ganda_kompleks`.
3. **Tepat 2 opsi yang teksnya Benar/Salah (atau True/False)** → `benar_salah`.
4. **Ada penanda pasangan** (`A. Kiri = Kanan` atau blok `Kiri => Kanan`) → `menjodohkan`.
5. Selain itu → `pilihan_ganda` (default lama, tetap kompatibel).

### 2c. Sintaks kunci & jawaban
- PG: `Kunci: B`
- Ganda kompleks: `Kunci: A, C, D`
- Benar/salah: opsi ditulis `A. Benar` / `B. Salah`, lalu `Kunci: A` **atau**
  langsung `Kunci: Benar`.
- Isian singkat: `Jawaban: jakarta | DKI Jakarta | ibukota` (alternatif dipisah `|`).
- Menjodohkan: pasangan `Pasangan:` baris-baris `Indonesia = Jakarta` (kiri=kanan).
- Essay: cukup soal (boleh `Pembahasan:`/rubrik diabaikan untuk MVP) — dinilai manual.

### 2d. Gambar (Word .docx)
- Gambar yang ditempel **langsung di dokumen** akan diekstrak. Posisinya menentukan
  pemiliknya:
  - Gambar di area teks soal (sebelum opsi) → `questions.gambar`.
  - Gambar tepat setelah huruf opsi (mis. baris `A.` lalu gambar, atau `A. <img>`) →
    `options[A].gambar`.
- **Hanya .docx** yang mendukung ekstraksi gambar biner. PDF tetap teks-only (gambar
  di PDF tak bisa diambil andal). CSV memakai kolom **URL gambar** (`gambar_url`,
  `opsi_a_gambar`, dst), bukan biner.
- Batas: maks 2 MB/gambar (mengikuti API yang ada), format umum (png/jpg/webp/gif).

---

## 3. Arsitektur perubahan

### 3.1 Model data — `src/lib/importers/types.ts`
Perluas tipe (tetap backward-compatible):
```ts
export type ParsedJenis =
  | "pilihan_ganda" | "ganda_kompleks" | "essay"
  | "benar_salah" | "isian_singkat" | "menjodohkan";

export interface ParsedOption {
  key: string;            // "A".. (boleh > E untuk GK/menjodohkan)
  teks: string;
  gambar?: string | null; // URL publik (sudah diupload saat parse)
  is_correct?: boolean;   // diisi parser utk multi-kunci; final tetap recompute
  pasangan?: string | null; // sisi-kanan utk menjodohkan
}

export interface ParsedQuestion {
  nomor: number | null;
  jenis: ParsedJenis;          // BARU (default pilihan_ganda)
  teks_soal: string;
  gambar?: string | null;      // BARU — URL publik
  options: ParsedOption[];
  kunci: string | null;        // tetap (1 huruf, utk PG/BS)
  kunci_list?: string[];       // BARU — multi-kunci (GK)
  jawaban?: string[];          // BARU — alternatif (isian) / rubrik (essay)
  bobot: number | null;
  source?: ImportSource;
}
```
`PreviewRow` ikut diperluas (membawa `jenis`, `gambar`, dll).

### 3.2 Parser — pisahkan jadi modul yang jelas
- `base-text-importer.ts` di-refactor: pecah jadi blok per-soal dulu (split saat
  ketemu pola nomor), lalu **`detectAndParseQuestion(block)`** yang:
  menarik `Tipe:`, opsi (regex diperluas `[A-Za-z]` + dukung baris pasangan),
  `Kunci:`/`Jawaban:`/`Pasangan:`, lalu jalankan heuristik §2b, dan menempatkan
  marker gambar `[[IMG:n]]` ke soal/opsi sesuai konteks.
- File baru `src/lib/importers/detect-type.ts` — fungsi murni untuk heuristik &
  normalisasi sinonim (mudah di-unit-test).

### 3.3 Ekstraksi gambar Word — `docx-importer.ts`
Ganti `extractRawText` → `mammoth.convertToHtml` dengan handler gambar:
```ts
const images: { buffer: Buffer; contentType: string }[] = [];
const options = {
  convertImage: mammoth.images.imgElement(async (image) => {
    const buf = Buffer.from(await image.readAsArrayBuffer());
    const idx = images.push({ buffer: buf, contentType: image.contentType }) - 1;
    return { src: "", alt: `[[IMG:${idx}]]` }; // tanam marker posisi
  }),
};
const { value: html } = await mammoth.convertToHtml({ buffer }, options);
const text = htmlToTextPreservingMarkers(html); // <p>→newline, ambil alt [[IMG:n]], buang tag lain
```
- `htmlToTextPreservingMarkers`: util kecil (regex) yang mengubah `<p>/<br>` jadi
  newline, mengekstrak `[[IMG:n]]` dari `alt`, dan men-strip tag sisanya + decode
  entity. (Tanpa dependency baru.)
- Setelah parse teks→soal, **upload tiap gambar yang benar-benar dipakai** ke
  `question-images` (pakai `createServiceClient().storage`, logika sama seperti
  `/api/upload/image`), ganti marker → public URL pada `gambar` soal/opsi.
  - Helper baru `src/lib/importers/upload-image.ts` (server-only) supaya bisa dipakai
    importer & route lama berbagi kode.
  - **Upload saat parse** (bukan saat finalisasi): preview bisa menampilkan thumbnail,
    payload tidak membengkak base64. (Trade-off: gambar yang batal diimport jadi
    orphan — diterima; opsional ada cron pembersih di §6.)

### 3.4 Validasi — `validate-import.ts` jadi *type-aware*
Pecah per `jenis`:
- **pilihan_ganda**: ≥2 opsi, tepat 1 kunci valid (aturan lama).
- **ganda_kompleks**: ≥2 opsi, ≥1 kunci; semua kunci harus menunjuk opsi yang ada.
- **benar_salah**: tepat 2 opsi, 1 kunci (terima `Benar/Salah` atau A/B).
- **isian_singkat**: ≥1 jawaban alternatif; tidak butuh opsi A–E.
- **menjodохkan**: jumlah pasangan genap & seimbang (kiri↔kanan).
- **essay**: tidak butuh opsi/kunci.
- **Aturan gambar**: opsi/soal **valid jika punya teks ATAU gambar** (hilangkan error
  "teks kosong" bila ada `gambar`).
- Naikkan cap opsi dari 5 → mengikuti schema (≤20) untuk GK/menjodohkan; PG/BS tetap
  wajar. Bobot kosong tetap auto-bagi 100/n (logika lama dipertahankan).

### 3.5 Finalisasi — `import.ts`
- Insert `jenis_soal` + `gambar` per soal.
- Susun opsi dengan `gambar` + `is_correct` per jenis:
  - PG/BS: 1 benar; GK: banyak benar; isian: tiap alternatif jadi opsi `is_correct=true`
    (mengikuti pola scoring isian singkat yang ada di `scoring.ts` — **akan diverifikasi
    saat eksekusi** agar cocok dengan cara student menjawab); menjodohkan: simpan
    pasangan sesuai konvensi `QuestionForm`.
  - essay: tanpa opsi.
- Validasi ulang server tetap (anti-bypass preview).

> ⚠️ Sebelum koding finalisasi, **verifikasi konvensi penyimpanan** untuk isian singkat
> & menjodohkan dengan membaca `QuestionForm.tsx` + `scoring.ts` + `createQuestion`
> di `actions/question.ts`, supaya soal hasil import 100% identik strukturnya dengan
> soal yang dibuat manual (kunci, urutan opsi, pasangan).

### 3.6 UI — `UnifiedImporter.tsx` + preview
- **Perbaiki payload**: bawa `jenis`, `gambar`, `kunci_list`, `jawaban`, `pasangan`
  (sekarang dibuang).
- Preview per baris menampilkan: **badge jenis**, **thumbnail gambar** (soal & opsi),
  kunci jamak, alternatif jawaban. Reuse warna badge dari `QuestionList`.
- Ringkasan atas: tambah hitung per-jenis & jumlah gambar terdeteksi.
- CSV: tambah parser kolom baru (lihat §4).

### 3.7 Panduan & template — `FormatGuideModal.tsx` (+ unduhan)
- Tulis ulang panduan: contoh tiap jenis, sintaks `Tipe:`/kunci jamak/`Jawaban:`/
  `Pasangan:`, dan cara menaruh gambar.
- Sediakan **template .docx** & **CSV** terbaru untuk diunduh (file statis di `public/`
  atau generator). Hilangkan klaim lama "jangan pakai gambar".

---

## 4. Format CSV baru (kompatibel mundur)
Kolom: `nomor, tipe, teks_soal, gambar_url, opsi_a..opsi_e, opsi_a_gambar..opsi_e_gambar,
kunci, jawaban, bobot`.
- `tipe` boleh kosong → auto-deteksi.
- `kunci` multi pakai `A;C`. `jawaban` (isian) pakai `jakarta|DKI`. Pasangan via
  `opsi_x` = "Kiri=>Kanan" untuk menjodohkan.
- Gambar via URL (CSV tak bisa biner). Header lama tetap terbaca (kolom baru opsional).

---

## 5. Rencana eksekusi (urutan PR/commit)
Dibangun sekaligus tapi commit bertahap supaya mudah direview & dites:

1. **Tipe & parser inti** — types.ts, detect-type.ts, refactor base-text-importer
   (penanda + heuristik + bobot + multi-kunci). + unit test parser/detector.
2. **Validasi type-aware** — validate-import.ts per jenis + aturan gambar. + unit test.
3. **Finalisasi** — import.ts set jenis_soal/gambar/opsi per jenis (sesudah verifikasi
   konvensi isian/menjodohkan). + test integrasi `import.test.ts`.
4. **Ekstraksi gambar Word** — docx-importer + upload-image helper + html→text marker.
5. **UI preview + payload + CSV** — UnifiedImporter, CsvParser, thumbnail & badge.
6. **Panduan + template** — FormatGuideModal, file template, copy.
7. **Verifikasi menyeluruh** (tsc/eslint/vitest) → commit → merge `main` → deploy.

Tiap langkah: `npx tsc --noEmit` + `npx eslint src` + `npx vitest run` hijau.

## 6. Risiko & catatan
- **Orphan image** (upload saat parse lalu batal): minor; bisa ditambah cron pembersih
  `question-images` yang tak tereferensi (opsional, menyusul).
- **Variasi format Word** sangat beragam → andalkan `Tipe:`/penanda untuk kasus sulit,
  dan preview wajib dicek guru sebelum simpan (sudah ada).
- **PDF**: gambar tetap tidak didukung — komunikasikan jelas di UI (badge eksperimental
  sudah ada) + sarankan Word.
- **Tanpa dependency baru** (mammoth & pdf-parse sudah terpasang); html→text util ditulis
  sendiri agar ringan.

## 7. Verifikasi akhir (manual)
Siapkan 1 dokumen Word campuran berisi keenam jenis + minimal 1 gambar di soal & 1 di
opsi, lalu:
1. Upload → preview menampilkan jenis benar, thumbnail gambar muncul, kunci jamak benar.
2. Import Final → buka Kelola Soal: tiap soal jenisnya tepat, gambar tampil di soal &
   opsi, kunci/alternatif sesuai.
3. Jalankan ujian sebagai siswa → gambar render, scoring tiap jenis benar.
4. Uji CSV (dgn URL gambar) & PDF (teks-only) tetap jalan.
