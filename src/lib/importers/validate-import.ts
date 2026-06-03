import type { ParsedQuestion, ParsedOption, ParsedJenis, PreviewRow } from "./types";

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

function validateByJenis(
  jenis: ParsedJenis,
  q: ParsedQuestion,
  errors: string[]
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

  // Validasi kunci
  if (jenis === "ganda_kompleks") {
    const keys = q.kunci_list ?? [];
    if (keys.length < 1) {
      errors.push("Ganda kompleks butuh minimal 1 kunci (Kunci: A, C)");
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
      errors.push("Kunci jawaban tidak ditemukan");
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

  let emptyBobotCount = 0;
  questions.forEach((q) => {
    if (q.bobot === null || q.bobot === undefined || q.bobot <= 0) emptyBobotCount++;
  });
  const defaultBobot =
    emptyBobotCount > 0 && questions.length > 0
      ? Math.round((100 / questions.length) * 100) / 100
      : 0;

  questions.forEach((q, idx) => {
    const errors: string[] = [];
    const warnings: string[] = [];
    const jenis: ParsedJenis = q.jenis ?? "pilihan_ganda";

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

    // Validasi spesifik jenis
    validateByJenis(jenis, q, errors);

    // Bobot
    let finalBobot = q.bobot;
    if (finalBobot === null || finalBobot === undefined || isNaN(finalBobot) || finalBobot <= 0) {
      finalBobot = defaultBobot;
      warnings.push(`Bobot kosong, otomatis diisi ${defaultBobot}`);
    }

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
      options: (q.options ?? []).map((opt) => ({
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

  return previewRows;
}
