import type { ParsedQuestion, PreviewRow } from "./types";

export function validateParsedQuestions(questions: ParsedQuestion[]): PreviewRow[] {
  const previewRows: PreviewRow[] = [];
  const usedNomor = new Set<number>();

  // Hitung jumlah soal yang tidak punya bobot
  let emptyBobotCount = 0;
  questions.forEach((q) => {
    if (q.bobot === null || q.bobot <= 0) emptyBobotCount++;
  });

  const defaultBobot = emptyBobotCount > 0 ? Math.round((100 / questions.length) * 100) / 100 : 0;

  questions.forEach((q, idx) => {
    const errors: string[] = [];

    // Validasi Nomor
    if (q.nomor === null || isNaN(q.nomor)) {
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
    if (!q.options || q.options.length < 2) {
      errors.push("Minimal 2 opsi jawaban diperlukan");
    } else if (q.options.length > 5) {
      errors.push("Maksimal 5 opsi jawaban");
    }

    const availableKeys = q.options.map((o) => o.key.toUpperCase());

    // Validasi Kunci
    if (!q.kunci) {
      errors.push("Kunci jawaban tidak ditemukan");
    } else {
      const kunciUpper = q.kunci.toUpperCase();
      const validKeys = ["A", "B", "C", "D", "E"];
      if (!validKeys.includes(kunciUpper)) {
        errors.push(`Kunci '${kunciUpper}' tidak dikenali`);
      } else if (!availableKeys.includes(kunciUpper)) {
        errors.push(`Kunci '${kunciUpper}' menunjuk ke opsi yang tidak ada`);
      }
    }

    // Assign Bobot Default jika kosong
    let finalBobot = q.bobot;
    if (finalBobot === null || isNaN(finalBobot) || finalBobot <= 0) {
      finalBobot = defaultBobot;
    }

    previewRows.push({
      _index: idx + 1,
      _errors: errors,
      nomor: q.nomor,
      teks_soal: q.teks_soal,
      options: q.options,
      kunci: q.kunci ? q.kunci.toUpperCase() : null,
      bobot: finalBobot,
      source: q.source,
    });
  });

  return previewRows;
}
