import * as mammoth from "mammoth";
import { parseTextToQuestions } from "./base-text-importer";
import { parseDocxStructured } from "./docx-structured";
import { htmlToTextWithMarkers } from "./html-to-text";
import { uploadImportImage } from "./upload-image";
import { docxXmlToHtml } from "./docx-xml";
import { extractTablesToMarkers, reinsertTablesIntoQuestions, applyAnswerKeyFromTables } from "./extract-tables";
import { cleanImportedQuestions } from "./clean-text";
import { annotateListRoles, stripListRoleMarkers } from "./docx-list-roles";
import { auditDocument, fingerprintFromHtml } from "./import-audit";
import { convertSupSubHtml } from "./sup-sub";
import type { ParsedQuestion } from "./types";

/**
 * Skor strategi = jumlah soal yang punya >=2 opsi (MC asli). Essay TIDAK
 * dihitung: dokumen auto-numbering yang salah-baca literal menghasilkan banyak
 * "essay" sampah (blok kunci & angka tabel), itu tak boleh mengalahkan parser
 * struktural yang menghasilkan pilihan ganda sungguhan.
 */
function wellFormedScore(qs: ParsedQuestion[]): number {
  return qs.filter((q) => (q.options?.length ?? 0) >= 2).length;
}

interface RawImage {
  buffer: Buffer;
  contentType: string;
}

/** Upload gambar yang benar-benar dipakai, lalu ganti gambarRef -> URL pada soal/opsi. */
async function resolveImageRefs(questions: ParsedQuestion[], images: RawImage[]): Promise<void> {
  const used = new Set<number>();
  for (const q of questions) {
    if (q.gambarRef !== undefined) used.add(q.gambarRef);
    for (const o of q.options) if (o.gambarRef !== undefined) used.add(o.gambarRef);
  }
  if (used.size === 0) return;

  const urlByIdx = new Map<number, string>();
  await Promise.all(
    [...used].map(async (idx) => {
      const img = images[idx];
      if (!img) return;
      const url = await uploadImportImage(img.buffer, img.contentType);
      if (url) urlByIdx.set(idx, url);
    })
  );

  for (const q of questions) {
    if (q.gambarRef !== undefined) {
      q.gambar = urlByIdx.get(q.gambarRef) ?? null;
      delete q.gambarRef;
    }
    for (const o of q.options) {
      if (o.gambarRef !== undefined) {
        o.gambar = urlByIdx.get(o.gambarRef) ?? null;
        delete o.gambarRef;
      }
    }
  }
}

/**
 * Dari HTML (mammoth ATAU extractor ber-rumus) -> daftar soal.
 * Dua strategi: (1) literal — penomoran/opsi diketik manual (1., A., Kunci:);
 * (2) struktural — penomoran otomatis Word (auto-list) + kunci bold/di akhir.
 * Pilih yang menghasilkan lebih banyak soal berbentuk benar.
 */
function htmlToQuestions(html: string): ParsedQuestion[] {
  // Penanda peran daftar ([[LR:Q]]/[[LR:O]]) hanya dibaca parser struktural.
  const text = htmlToTextWithMarkers(stripListRoleMarkers(html));
  if (!text || text.trim() === "") return [];
  const literalQs = parseTextToQuestions(text, "docx");
  const structuralQs = parseDocxStructured(html);
  const chosen = wellFormedScore(structuralQs) > wellFormedScore(literalQs) ? structuralQs : literalQs;
  return cleanImportedQuestions(
    chosen.map((q) => ({
      ...q,
      teks_soal: stripListRoleMarkers(q.teks_soal),
      options: q.options.map((o) => ({ ...o, teks: stripListRoleMarkers(o.teks) })),
    }))
  );
}

export async function parseDocxBuffer(
  rawBuffer: Buffer
): Promise<{ data?: ParsedQuestion[]; error?: string; notes?: string[] }> {
  try {
    // Tandai peran daftar Word (huruf = opsi, angka berselang = nomor soal) karena
    // mammoth tidak menyimpan format penomoran. Gagal → buffer asli.
    const buffer = await annotateListRoles(rawBuffer);
    // (1) Jalur ber-rumus: bila dokumen memuat OMML, baca document.xml langsung
    // agar rumus (dan opsi rumus yang dibuang mammoth) ikut terbaca sebagai LaTeX.
    // Aktif hanya untuk dokumen matematika/sains; selain itu kembalikan null.
    let mathResult: Awaited<ReturnType<typeof docxXmlToHtml>> = null;
    try {
      mathResult = await docxXmlToHtml(buffer);
    } catch (e) {
      console.error("OMML extractor error (fallback ke mammoth):", e);
      mathResult = null;
    }
    if (mathResult) {
      // Pangkat/indeks berformat Word (x⁴, H₂O) → karakter Unicode sebelum dibaca parser.
      const { html: htmlNoTables, tables } = extractTablesToMarkers(convertSupSubHtml(mathResult.html));
      const questions = htmlToQuestions(htmlNoTables);
      if (questions.length > 0) {
        applyAnswerKeyFromTables(questions, tables); // tabel kunci → kunci soal
        reinsertTablesIntoQuestions(questions, tables);
        // Pemeriksa otomatis: cocokkan hasil dengan sidik jari dokumen (sebelum unggah gambar).
        const notes = auditDocument(questions, fingerprintFromHtml(htmlNoTables));
        await resolveImageRefs(questions, mathResult.images);
        return { data: questions, notes };
      }
      // 0 soal -> jatuh ke mammoth (jangan gagal lebih dulu).
    }

    // (2) Jalur mammoth (default untuk semua dokumen lain).
    const images: RawImage[] = [];

    // Tanam penanda posisi [[IMG:n]] lewat atribut src tiap gambar.
    const convertImage = mammoth.images.imgElement(async (image) => {
      const buf = await image.readAsBuffer();
      const idx = images.push({ buffer: buf, contentType: image.contentType }) - 1;
      return { src: `[[IMG:${idx}]]` };
    });

    const result = await mammoth.convertToHtml({ buffer }, { convertImage });
    // Pangkat/indeks berformat Word (x⁴, H₂O) → karakter Unicode sebelum dibaca parser.
    const html = convertSupSubHtml(result.value);

    if (!html || htmlToTextWithMarkers(stripListRoleMarkers(html)).trim() === "") {
      return { error: "Dokumen Word kosong atau tidak dapat dibaca teksnya." };
    }

    // Pertahankan tabel: ganti <table> dengan penanda [[TBL:n]] sebelum dipipihkan.
    const { html: htmlNoTables, tables } = extractTablesToMarkers(html);
    const questions = htmlToQuestions(htmlNoTables);

    if (questions.length === 0) {
      return { error: "Tidak ada soal terdeteksi. Pastikan format penomoran sesuai (misal: 1. Teks Soal)." };
    }

    // Kunci jawaban dari tabel khusus (mis. "KUNCI JAWABAN") → set kunci soal.
    applyAnswerKeyFromTables(questions, tables);
    // Swap penanda kembali jadi HTML tabel di teks_soal/opsi.
    reinsertTablesIntoQuestions(questions, tables);
    // Pemeriksa otomatis: cocokkan hasil dengan sidik jari dokumen (sebelum unggah gambar).
    const notes = auditDocument(questions, fingerprintFromHtml(htmlNoTables));
    await resolveImageRefs(questions, images);

    return { data: questions, notes };
  } catch (error) {
    console.error("Docx Import Error:", error);
    return { error: "Terjadi kesalahan saat memproses file Word." };
  }
}
