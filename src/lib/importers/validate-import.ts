import type { ParsedQuestion, ParsedOption, ParsedJenis, PreviewRow } from "./types";
import { questionAuditNotes } from "./import-audit";

export const MAX_IMPORT_QUESTIONS = 200;
const MAX_OPTIONS = 10;
const KEY_RE = /^[A-J]$/;

export function getImportValidationSummary(rows: PreviewRow[]) {
  return rows.reduce(
    (summary, row) => {
      if (row._errors.length > 0) summary.invalidRows += 1;
      if (row._warnings.length > 0) summary.warningRows += 1;
      summary.errors += row._errors.length;
      summary.warnings += row._warnings.length;
      return summary;
    },
    { invalidRows: 0, warningRows: 0, errors: 0, warnings: 0 }
  );
}

function hasText(value: string | null | undefined): boolean {
  return typeof value === "string" && value.trim() !== "";
}

function optionHasImage(opt: ParsedOption): boolean {
  return hasText(opt.gambar) || opt.gambarRef !== undefined;
}

function optionFilled(opt: ParsedOption): boolean {
  return hasText(opt.teks) || optionHasImage(opt);
}

function questionHasImage(q: ParsedQuestion): boolean {
  return hasText(q.gambar) || q.gambarRef !== undefined;
}

/** Validasi opsi A–J standar (PG / GK / benar-salah). */
function validateLetterOptions(options: ParsedOption[], errors: string[]) {
  const seen = new Set<string>();
  for (const opt of options) {
    const key = opt.key?.toUpperCase();
    if (!key || !KEY_RE.test(key)) {
      errors.push(`Opsi '${opt.key || "-"}' tidak dikenali`);
      continue;
    }
    if (seen.has(key)) errors.push(`Opsi ${key} duplikat`);
    seen.add(key);
    if (!optionFilled(opt)) errors.push(`Opsi ${key} kosong (tidak ada teks/gambar)`);
  }
}

const KEY_MISSING_NOTE = "Kunci belum terbaca — atur saat edit soal sebelum ujian";

function validateByJenis(
  jenis: ParsedJenis,
  q: ParsedQuestion,
  errors: string[],
  warnings: string[]
) {
  const options = q.options ?? [];
  const filledOptions = options.filter(optionFilled);
  const availableKeys = filledOptions.map((o) => o.key.toUpperCase());

  if (jenis === "essay") {
    return; // cukup teks soal
  }

  if (jenis === "isian_singkat") {
    const answers = (q.jawaban && q.jawaban.length > 0
      ? q.jawaban
      : options.map((o) => o.teks)
    ).filter(hasText);
    if (answers.length < 1) {
      errors.push("Isian singkat butuh minimal 1 alternatif jawaban (Jawaban: ...)");
    }
    return;
  }

  if (jenis === "menjodohkan") {
    const pairs = options.filter((o) => hasText(o.teks) && hasText(o.pasangan));
    if (pairs.length < 2) {
      errors.push("Menjodohkan butuh minimal 2 pasangan (Pasangan: Kiri = Kanan)");
    }
    options.forEach((o, i) => {
      if (!hasText(o.teks) || !hasText(o.pasangan)) {
        errors.push(`Pasangan ke-${i + 1} tidak lengkap (butuh sisi kiri dan kanan)`);
      }
    });
    return;
  }

  // Jenis berbasis opsi huruf
  validateLetterOptions(options, errors);

  if (jenis === "benar_salah") {
    if (filledOptions.length !== 2) errors.push("Benar/Salah harus punya tepat 2 opsi");
  } else if (filledOptions.length < 2) {
    errors.push("Minimal 2 opsi jawaban diperlukan");
  }
  if (options.length > MAX_OPTIONS) errors.push(`Maksimal ${MAX_OPTIONS} opsi jawaban`);

  // Validasi kunci. Kunci yang TIDAK terbaca -> peringatan (tetap bisa diimport,
  // guru set manual saat edit). Kunci yang ADA tapi salah arah -> error.
  if (jenis === "ganda_kompleks") {
    const keys = q.kunci_list ?? [];
    if (keys.length < 1) {
      warnings.push(KEY_MISSING_NOTE);
    } else {
      for (const k of keys) {
        const ku = k.toUpperCase();
        if (!KEY_RE.test(ku)) errors.push(`Kunci '${ku}' tidak dikenali`);
        else if (!availableKeys.includes(ku)) errors.push(`Kunci '${ku}' menunjuk ke opsi yang tidak ada`);
      }
    }
  } else {
    // pilihan_ganda & benar_salah: tepat satu kunci
    if (!q.kunci) {
      warnings.push(KEY_MISSING_NOTE);
    } else {
      const ku = q.kunci.toUpperCase();
      if (!KEY_RE.test(ku)) errors.push(`Kunci '${ku}' tidak dikenali`);
      else if (!availableKeys.includes(ku)) errors.push(`Kunci '${ku}' menunjuk ke opsi yang tidak ada`);
    }
  }
}

export function validateParsedQuestions(questions: ParsedQuestion[]): PreviewRow[] {
  const previewRows: PreviewRow[] = [];
  const usedNomor = new Set<number>();
  const shouldWarnLimit = questions.length > MAX_IMPORT_QUESTIONS;

  questions.forEach((q, idx) => {
    const errors: string[] = [];
    const warnings: string[] = [];
    let jenis: ParsedJenis = q.jenis ?? "pilihan_ganda";
    let workingOptions: ParsedOption[] = q.options ?? [];

    const isLetterType =
      jenis === "pilihan_ganda" || jenis === "ganda_kompleks" || jenis === "benar_salah";
    const filledCount = workingOptions.filter(optionFilled).length;

    // KUNCI huruf yang terbaca = sinyal kuat ini Pilihan Ganda (essay/isian/
    // menjodohkan tidak punya kunci A–J). Berlaku WALAU parser sempat menandai
    // jenis sebagai essay karena opsinya (gambar/persamaan matematika) tak terbaca.
    const gkKunci = (q.kunci_list ?? []).map((k) => k.toUpperCase()).filter((k) => KEY_RE.test(k));
    const singleKunci = q.kunci && KEY_RE.test(q.kunci.toUpperCase()) ? q.kunci.toUpperCase() : null;
    const hasLetterKunci = gkKunci.length > 0 || !!singleKunci;

    if ((jenis === "essay" || isLetterType) && filledCount < 2 && hasLetterKunci) {
      // Opsi belum terbaca TAPI kunci ada -> TETAP Pilihan Ganda (atau GK).
      // Buat opsi placeholder A.. (min 5, cukup memuat kunci), tandai kunci;
      // guru melengkapi teks/gambar opsi saat Edit.
      const keys = gkKunci.length > 0 ? gkKunci : [singleKunci as string];
      jenis = gkKunci.length > 0 ? "ganda_kompleks" : "pilihan_ganda";
      const maxIdx = Math.max(...keys.map((k) => k.charCodeAt(0) - 65));
      const target = Math.min(MAX_OPTIONS, Math.max(5, maxIdx + 1));
      workingOptions = Array.from({ length: target }, (_, i) => {
        const letter = String.fromCharCode(65 + i);
        return {
          key: letter,
          teks: `Opsi ${letter}`,
          gambar: null,
          is_correct: keys.includes(letter),
        } as ParsedOption;
      });
      warnings.push(
        "Opsi kemungkinan berupa gambar/persamaan dan belum terbaca otomatis — diimpor sebagai Pilihan Ganda (opsi placeholder, kunci sudah ditandai). Lengkapi teks/gambar opsi saat Edit."
      );
    } else if (isLetterType && (filledCount < 2 || filledCount > MAX_OPTIONS)) {
      // PG/GK/benar-salah dengan opsi tak cukup & TANPA kunci -> Essay (lama).
      jenis = "essay";
      warnings.push(
        "Opsi tidak rapi (mungkin berupa gambar/menyerap konten lain) — diimpor sebagai Essay; lengkapi opsi & kunci saat Edit."
      );
    }

    // Nomor
    if (q.nomor === null || isNaN(q.nomor) || !Number.isInteger(q.nomor) || q.nomor <= 0) {
      errors.push("Nomor soal tidak terbaca atau tidak valid");
    } else {
      if (usedNomor.has(q.nomor)) errors.push(`Nomor soal ${q.nomor} duplikat`);
      usedNomor.add(q.nomor);
    }

    // Teks soal (boleh kosong bila ada gambar soal)
    if (!hasText(q.teks_soal) && !questionHasImage(q)) {
      errors.push("Teks soal kosong");
    }

    // Validasi spesifik jenis (pakai opsi efektif, termasuk placeholder bila dibuat)
    validateByJenis(jenis, { ...q, options: workingOptions }, errors, warnings);

    // Bobot: pakai dari file bila ada (>0); jika tidak, biarkan 0 — atur nanti
    // lewat "Set Total 100" atau edit manual. Tidak dibagi otomatis.
    const b = q.bobot;
    const finalBobot = typeof b === "number" && !isNaN(b) && b > 0 ? b : 0;

    if (shouldWarnLimit) {
      errors.push(`Jumlah soal melebihi batas ${MAX_IMPORT_QUESTIONS} soal per import`);
    }
    if (q.source === "pdf") {
      warnings.push("PDF bersifat eksperimental, periksa teks soal dan opsi dengan teliti");
    }

    previewRows.push({
      _index: idx + 1,
      _errors: errors,
      _warnings: warnings,
      nomor: q.nomor,
      jenis,
      teks_soal: q.teks_soal,
      gambar: q.gambar ?? null,
      gambarRef: q.gambarRef,
      options:
        jenis === "essay"
          ? []
          : workingOptions.map((opt) => ({
              key: opt.key?.toUpperCase() || "",
              teks: opt.teks?.trim() || "",
              gambar: opt.gambar ?? null,
              gambarRef: opt.gambarRef,
              is_correct: opt.is_correct,
              pasangan: opt.pasangan ?? null,
            })),
      kunci: q.kunci ? q.kunci.toUpperCase() : null,
      kunci_list: q.kunci_list?.map((k) => k.toUpperCase()),
      jawaban: q.jawaban,
      bobot: finalBobot,
      source: q.source,
    });
  });

  // Pemeriksa otomatis per soal (semua sumber): tanda opsi/kunci belum terpisah,
  // bobot 0 padahal soal lain berbobot. Hanya catatan — tidak memblokir import.
  questionAuditNotes(questions).forEach((notes, i) => {
    const row = previewRows[i];
    if (row) for (const note of notes) if (!row._warnings.includes(note)) row._warnings.push(note);
  });

  return previewRows;
}
