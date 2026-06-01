import type { ParsedQuestion, PreviewRow } from "./types";

export const MAX_IMPORT_QUESTIONS = 200;
const VALID_OPTION_KEYS = ["A", "B", "C", "D", "E"];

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

export function validateParsedQuestions(questions: ParsedQuestion[]): PreviewRow[] {
  const previewRows: PreviewRow[] = [];
  const usedNomor = new Set<number>();
  const shouldWarnLimit = questions.length > MAX_IMPORT_QUESTIONS;

  // Hitung jumlah soal yang tidak punya bobot
  let emptyBobotCount = 0;
  questions.forEach((q) => {
    if (q.bobot === null || q.bobot <= 0) emptyBobotCount++;
  });

  const defaultBobot = emptyBobotCount > 0 ? Math.round((100 / questions.length) * 100) / 100 : 0;

  questions.forEach((q, idx) => {
    const errors: string[] = [];
    const warnings: string[] = [];

    // Validasi Nomor
    if (q.nomor === null || isNaN(q.nomor) || !Number.isInteger(q.nomor) || q.nomor <= 0) {
      errors.push("Nomor soal tidak terbaca atau tidak valid");
    } else {
      if (usedNomor.has(q.nomor)) {
        errors.push(`Nomor soal ${q.nomor} duplikat`);
      }
      usedNomor.add(q.nomor);
    }

    // Validasi Teks Soal
    if (!q.teks_soal || q.teks_soal.trim() === "") {
      errors.push("Teks soal kosong");
    }

    // Validasi Opsi
    const options = q.options || [];
    const nonEmptyOptions = options.filter((o) => o.teks && o.teks.trim() !== "");
    const uniqueOptionKeys = new Set<string>();

    for (const opt of options) {
      const key = opt.key?.toUpperCase();
      if (!key || !VALID_OPTION_KEYS.includes(key)) {
        errors.push(`Opsi '${opt.key || "-"}' tidak dikenali`);
        continue;
      }
      if (uniqueOptionKeys.has(key)) {
        errors.push(`Opsi ${key} duplikat`);
      }
      uniqueOptionKeys.add(key);
      if (!opt.teks || opt.teks.trim() === "") {
        errors.push(`Teks opsi ${key} kosong`);
      }
    }

    if (!options || nonEmptyOptions.length < 2) {
      errors.push("Minimal 2 opsi jawaban diperlukan");
    } else if (options.length > 5) {
      errors.push("Maksimal 5 opsi jawaban");
    }

    const availableKeys = nonEmptyOptions.map((o) => o.key.toUpperCase());

    // Validasi Kunci
    if (!q.kunci) {
      errors.push("Kunci jawaban tidak ditemukan");
    } else {
      const kunciUpper = q.kunci.toUpperCase();
      if (!VALID_OPTION_KEYS.includes(kunciUpper)) {
        errors.push(`Kunci '${kunciUpper}' tidak dikenali`);
      } else if (!availableKeys.includes(kunciUpper)) {
        errors.push(`Kunci '${kunciUpper}' menunjuk ke opsi yang tidak ada`);
      }
    }

    // Assign Bobot Default jika kosong
    let finalBobot = q.bobot;
    if (finalBobot === null || isNaN(finalBobot) || finalBobot <= 0) {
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
      teks_soal: q.teks_soal,
      options: options.map((opt) => ({
        key: opt.key?.toUpperCase() || "",
        teks: opt.teks?.trim() || "",
      })),
      kunci: q.kunci ? q.kunci.toUpperCase() : null,
      bobot: finalBobot,
      source: q.source,
    });
  });

  return previewRows;
}
