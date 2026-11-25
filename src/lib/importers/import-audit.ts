/**
 * Pemeriksa otomatis hasil import ("lapis 2"): mencocokkan soal yang terbaca
 * dengan "sidik jari" dokumen, lalu menandai yang janggal agar guru memeriksa
 * sebelum Import Final. Tidak mengubah soal — hanya memberi catatan.
 *
 *  - Catatan DOKUMEN (Word): jumlah nomor soal Word, baris "Kunci:", baris
 *    "Bobot:", dan gambar di file vs yang terbaca.
 *  - Catatan PER SOAL (semua sumber): teks soal memuat opsi A/B/C atau baris
 *    Kunci/Bobot (tanda opsi/kunci belum terpisah), bobot 0 padahal soal lain berbobot.
 */
import type { ParsedQuestion } from "./types";
import { htmlToTextWithMarkers } from "./html-to-text";
import { stripListRoleMarkers } from "./docx-list-roles";

export interface DocFingerprint {
  /** Jumlah nomor soal dari penomoran Word; null bila dokumen tak memakainya. */
  questionNumbers: number | null;
  /** Baris "Kunci: …" / "Jawaban: …" yang berisi nilai. */
  kunciLines: number;
  /** Baris "Bobot: n". */
  bobotLines: number;
  /** Gambar di dokumen (di luar tabel). */
  images: number;
}

const KUNCI_LINE = /^(?:kunci(?:\s+jawaban)?|jawaban|answer)\s*[:.]\s*\S/i;
const BOBOT_LINE = /^(?:bobot|poin|skor)\s*[:.=]?\s*\d/i;

/** Sidik jari dari HTML yang juga dibaca parser (tabel sudah diganti penanda). */
export function fingerprintFromHtml(html: string): DocFingerprint {
  const qMarks = (html.match(/\[\[LR:Q\]\]/g) ?? []).length;
  const lines = htmlToTextWithMarkers(stripListRoleMarkers(html))
    .split("\n")
    .map((l) => l.trim());
  const images = new Set((html.match(/\[\[IMG:\d+\]\]/g) ?? []).map((m) => m));
  return {
    questionNumbers: qMarks > 0 ? qMarks : null,
    kunciLines: lines.filter((l) => KUNCI_LINE.test(l)).length,
    bobotLines: lines.filter((l) => BOBOT_LINE.test(l)).length,
    images: images.size,
  };
}

// ---------- Catatan per soal ----------

const EMBEDDED_OPTIONS = /(?:^|\s)A[.)]\s+\S[\s\S]*?\sB[.)]\s+\S[\s\S]*?\sC[.)]\s+\S/;
const EMBEDDED_KEY_LINE = /(?:^|\s)(?:kunci(?:\s+jawaban)?|bobot)\s*:\s*\S/i;

export const AUDIT_NOTE = {
  embeddedOptions: "Teks soal tampak memuat opsi A, B, C — kemungkinan opsi belum terpisah dari soal.",
  embeddedKey: "Teks soal memuat 'Kunci:' atau 'Bobot:' — kunci bisa terlihat siswa. Periksa soal ini.",
  missingBobot:
    "Bobot soal ini 0 padahal soal lain punya bobot — mungkin pecahan dari soal sebelumnya, atau baris Bobot tidak terbaca.",
};

function plain(text: string | null | undefined): string {
  return (text ?? "").replace(/<[^>]+>/g, " ").replace(/&nbsp;/gi, " ");
}

/** Catatan per soal (indeks sejajar `questions`). Murni — dipakai validasi semua sumber. */
export function questionAuditNotes(questions: ParsedQuestion[]): string[][] {
  const withBobot = questions.filter((q) => (q.bobot ?? 0) > 0).length;
  const mostHaveBobot = questions.length >= 3 && withBobot / questions.length >= 0.7;

  return questions.map((q) => {
    const notes: string[] = [];
    const stem = plain(q.teks_soal);
    const noOptions = q.jenis === "essay" || q.jenis === "isian_singkat" || (q.options ?? []).length === 0;
    if (noOptions && EMBEDDED_OPTIONS.test(stem)) notes.push(AUDIT_NOTE.embeddedOptions);
    if (EMBEDDED_KEY_LINE.test(stem)) notes.push(AUDIT_NOTE.embeddedKey);
    if (mostHaveBobot && !((q.bobot ?? 0) > 0)) notes.push(AUDIT_NOTE.missingBobot);
    return notes;
  });
}

// ---------- Catatan dokumen ----------

/** Gambar yang terpasang ke soal/opsi (sebelum diunggah: lewat gambarRef). */
function attachedImages(questions: ParsedQuestion[]): number {
  const refs = new Set<number>();
  for (const q of questions) {
    if (q.gambarRef !== undefined) refs.add(q.gambarRef);
    for (const o of q.options ?? []) if (o.gambarRef !== undefined) refs.add(o.gambarRef);
  }
  return refs.size;
}

/** Catatan tingkat dokumen. Panggil SEBELUM gambar diunggah (masih memakai gambarRef). */
export function auditDocument(questions: ParsedQuestion[], fp: DocFingerprint): string[] {
  const notes: string[] = [];
  const n = questions.length;
  const flagged = questionAuditNotes(questions).filter((list) => list.length > 0).length;

  if (fp.questionNumbers !== null) {
    if (n < fp.questionNumbers) {
      notes.push(
        `File memiliki ${fp.questionNumbers} nomor soal, tetapi hanya ${n} soal terbaca. Kemungkinan ada soal yang tergabung dengan soal sebelumnya.`
      );
    } else if (n > fp.questionNumbers && flagged > 0) {
      notes.push(
        `File memiliki ${fp.questionNumbers} nomor soal, tetapi terbaca ${n} soal, ${flagged} di antaranya janggal (bertanda). Kemungkinan ada soal yang terpecah.`
      );
    }
  }

  if (fp.kunciLines >= 3 && fp.kunciLines > n) {
    notes.push(
      `Ada ${fp.kunciLines} baris Kunci di file, tetapi hanya ${n} soal terbaca. Kemungkinan ada soal yang tergabung.`
    );
  }

  if (fp.bobotLines >= 3) {
    const withBobot = questions.filter((q) => (q.bobot ?? 0) > 0).length;
    if (withBobot < fp.bobotLines) {
      notes.push(
        `Ada ${fp.bobotLines} baris Bobot di file, tetapi hanya ${withBobot} soal yang mendapat bobot. Periksa soal yang bobotnya 0.`
      );
    }
  }

  const lostImages = fp.images - attachedImages(questions);
  if (lostImages > 0) {
    notes.push(
      `${lostImages} gambar di file tidak terpasang ke soal mana pun (bisa jadi logo kop atau hiasan). Pastikan tidak ada gambar soal atau opsi yang hilang.`
    );
  }

  return notes;
}
