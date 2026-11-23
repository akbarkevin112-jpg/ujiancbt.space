import type { ParsedQuestion } from "./types";

/**
 * Bersihkan sisa format teks buatan AI yang sering ikut tertempel di dokumen soal:
 * - penanda sitasi "[cite: 2]", "[cite: 1, 3]", "[cite_start]"
 * - baris pemisah yang berdiri sendiri: "---", "***", "___", "==="
 * Dulu sisa ini ikut masuk ke soal, guru menghapusnya lewat editor, dan (sebelum
 * editor diperbaiki) enter di teks dialog ikut hilang.
 */
const CITE = /[ \t]*\[cite(?:_start|_end)?(?::[ \t]*[\d,\s-]*)?\]/gi;
const SEPARATOR_LINE = /^[ \t]*([-*_=])\1{2,}[ \t]*$/;

export function cleanImportedText(text: string): string {
  if (!text) return text;
  return text
    .split("\n")
    .map((line) => line.replace(CITE, ""))
    .filter((line) => !SEPARATOR_LINE.test(line))
    .join("\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

/** Terapkan ke teks soal, teks opsi, dan jawaban isian (mengubah objek di tempat). */
export function cleanImportedQuestions(questions: ParsedQuestion[]): ParsedQuestion[] {
  for (const q of questions) {
    q.teks_soal = cleanImportedText(q.teks_soal);
    for (const o of q.options) {
      o.teks = cleanImportedText(o.teks);
      if (typeof o.pasangan === "string") o.pasangan = cleanImportedText(o.pasangan);
    }
    if (Array.isArray(q.jawaban)) q.jawaban = q.jawaban.map(cleanImportedText);
  }
  return questions;
}
