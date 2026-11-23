/**
 * Buat template Word (.docx) untuk Import Soal: satu template lengkap + satu per jenis soal.
 *   node scripts/build-word-templates.mjs
 * Hasil: public/templates/*.docx (diunduh guru dari halaman Import Soal → Word).
 *
 * Format mengikuti importer (src/lib/importers): nomor diketik "1.", opsi "A." sampai "E.",
 * lalu baris Kunci / Jawaban / Pasangan / Tipe. Petunjuk untuk guru ditaruh di HEADER halaman
 * supaya tidak ikut terbaca sebagai soal. Jangan memakai huruf tebal pada opsi: opsi tebal
 * dibaca importer sebagai kunci jawaban.
 * Setiap template diuji otomatis di src/lib/importers/__tests__/word-templates.test.ts.
 */
import fs from "node:fs";
import path from "node:path";
import { Document, Packer, Paragraph, TextRun, Header, AlignmentType } from "docx";

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Z]:)/, "$1")), "..");
const OUT = path.join(ROOT, "public", "templates");

// ---------- contoh soal per jenis (satu baris = satu paragraf di Word) ----------
const PG = [
  ["Proses perubahan wujud zat dari cair menjadi gas disebut ....", "A. mencair", "B. membeku", "C. menguap", "D. menyublim", "E. mengembun", "Kunci: C"],
  ["Bilangan berikut yang merupakan kelipatan 7 adalah ....", "A. 15", "B. 21", "C. 26", "D. 30", "E. 34", "Kunci: B", "Bobot: 2"],
];
// Soal dengan teks bacaan/dialog: nomor DI DEPAN baris pertama teks, setiap baris dialog di baris sendiri.
const DIALOG = [
  "Rina: Good morning, Doni. You look sleepy.",
  "Doni: I stayed up late last night to finish my homework.",
  "Rina: You should go to bed earlier tonight.",
  "Doni: You are right. I will try.",
  "What does Rina suggest Doni do?",
  "A. Finish his homework tonight.",
  "B. Go to bed earlier.",
  "C. Wake up later tomorrow.",
  "D. Drink more coffee.",
  "E. Skip school tomorrow.",
  "Kunci: B",
];
const GK = [
  ["Pilihlah SEMUA pernyataan yang benar tentang fotosintesis!", "A. Terjadi di kloroplas", "B. Menghasilkan oksigen", "C. Membutuhkan cahaya matahari", "D. Menghasilkan karbon dioksida", "E. Terjadi pada sel hewan", "Kunci: A, B, C"],
  ["Manakah yang termasuk bilangan prima?", "A. 2", "B. 4", "C. 5", "D. 9", "E. 11", "Kunci: A, C, E"],
  ["Pilihlah provinsi yang berada di Pulau Jawa!", "A. Jawa Barat", "B. Bali", "C. Banten", "D. Lampung", "E. Sumatera Barat", "Kunci: A, C", "Tipe: ganda kompleks"],
];
const BS = [
  ["Indonesia memproklamasikan kemerdekaan pada tanggal 17 Agustus 1945.", "A. Benar", "B. Salah", "Kunci: Benar"],
  ["Matahari terbit dari arah barat.", "A. Benar", "B. Salah", "Kunci: Salah"],
];
const ISIAN = [
  ["Ibukota Provinsi Jawa Barat adalah ....", "Jawaban: Bandung | Kota Bandung"],
  ["Hasil dari 12 × 8 adalah ....", "Jawaban: 96"],
];
const JODOH = [
  ["Jodohkan nama provinsi dengan ibukotanya!", "Pasangan:", "Jawa Barat = Bandung", "Jawa Tengah = Semarang", "Jawa Timur = Surabaya", "Bali = Denpasar"],
];
const ESSAY = [
  ["Jelaskan proses terjadinya hujan!", "Tipe: essay", "Bobot: 10"],
  ["Tuliskan tiga contoh perilaku hidup sehat di sekolah!", "Tipe: essay"],
];

// ---------- petunjuk di header halaman ----------
const RULES_COMMON = [
  "Hapus contoh di bawah, lalu ketik soal Anda dengan pola yang sama. Simpan sebagai .docx lalu unggah di Kelola Soal → Import Soal → Word.",
  "Nomor soal diketik di awal (1. 2. 3.). Teks bacaan/dialog: tulis nomor di depan baris pertama teks, tiap baris dialog di baris sendiri.",
  "Gambar: tempel langsung di bawah teks soal (gambar soal) atau tepat setelah huruf opsi (gambar opsi). Jangan cetak tebal opsi.",
];
const RULES = {
  lengkap: "Semua jenis: Kunci: B (PG) · Kunci: A, C (PG kompleks) · Kunci: Benar (benar/salah) · Jawaban: … (isian) · Pasangan: Kiri = Kanan (menjodohkan) · Tipe: essay. Bobot: angka (opsional).",
  pg: "Pilihan ganda: opsi A. sampai E., lalu baris Kunci: B. Bobot: angka (opsional).",
  gk: "PG kompleks: opsi A. sampai E., lalu Kunci: berisi lebih dari satu huruf dipisah koma, mis. Kunci: A, C. Boleh tambah baris Tipe: ganda kompleks.",
  bs: "Benar/salah: opsi A. Benar dan B. Salah, lalu Kunci: Benar atau Kunci: Salah.",
  isian: "Isian singkat: tanpa opsi; baris Jawaban: berisi jawaban benar, alternatif dipisah tanda | (mis. Bandung | Kota Bandung).",
  jodoh: "Menjodohkan: baris Pasangan: lalu tiap pasangan di baris sendiri dengan pola Kiri = Kanan.",
  essay: "Essay: tanpa opsi; tambahkan baris Tipe: essay. Bobot: angka (opsional). Essay dinilai guru setelah ujian.",
};

// ---------- perakitan dokumen ----------
const FONT = "Calibri";
const para = (text) => new Paragraph({ children: [new TextRun({ text, font: FONT, size: 24 })], spacing: { after: 60 } });
const blank = () => new Paragraph({ children: [] });
const headerPara = (text, opts = {}) =>
  new Paragraph({ alignment: AlignmentType.LEFT, spacing: { after: 40 }, children: [new TextRun({ text, font: FONT, size: 18, color: "555555", ...opts })] });

/** items: array soal; tiap soal = [teks soal, ...baris berikutnya]. Soal dialog = array baris dengan baris pertama teks. */
function body(items) {
  const out = [];
  items.forEach((lines, i) => {
    lines.forEach((line, j) => out.push(para(j === 0 ? `${i + 1}. ${line}` : line)));
    out.push(blank());
  });
  return out;
}

function makeDoc(title, ruleKey, items) {
  return new Document({
    creator: "ujiancbt.space",
    title,
    sections: [
      {
        headers: {
          default: new Header({
            children: [headerPara(`${title} — ujiancbt.space`, { bold: true, color: "333333" }), headerPara(RULES[ruleKey]), ...RULES_COMMON.map((r) => headerPara(r))],
          }),
        },
        properties: { page: { margin: { top: 2600, bottom: 1200, left: 1300, right: 1300, header: 500 } } },
        children: body(items),
      },
    ],
  });
}

const TEMPLATES = [
  ["template-soal-lengkap.docx", "Template Soal Lengkap (semua jenis)", "lengkap", [PG[0], DIALOG, GK[0], BS[0], ISIAN[0], JODOH[0], ESSAY[0]]],
  ["template-pilihan-ganda.docx", "Template Soal Pilihan Ganda", "pg", [...PG, DIALOG]],
  ["template-pg-kompleks.docx", "Template Soal Pilihan Ganda Kompleks", "gk", GK],
  ["template-benar-salah.docx", "Template Soal Benar/Salah", "bs", BS],
  ["template-isian-singkat.docx", "Template Soal Isian Singkat", "isian", ISIAN],
  ["template-menjodohkan.docx", "Template Soal Menjodohkan", "jodoh", JODOH],
  ["template-essay.docx", "Template Soal Essay", "essay", ESSAY],
];

fs.mkdirSync(OUT, { recursive: true });
for (const [file, title, rule, items] of TEMPLATES) {
  const buf = await Packer.toBuffer(makeDoc(title, rule, items));
  fs.writeFileSync(path.join(OUT, file), buf);
  console.log(`${file}  ${(buf.length / 1024).toFixed(1)} KB  (${items.length} soal)`);
}
