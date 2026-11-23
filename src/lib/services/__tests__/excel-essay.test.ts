import { describe, it, expect, vi } from "vitest";

// excel-service mengimpor klien Supabase (server) — tidak dipakai buildExamWorkbook.
vi.mock("@/lib/supabase/server", () => ({ createServiceClient: () => ({}) }));

import { buildExamWorkbook, type ExportResult, type QuestionRow } from "../excel-service";

const questions: QuestionRow[] = [
  { id: "pg1", teks_soal: "<p>2 + 2 = ?</p>", order_num: 1, bobot: 40, jenis_soal: "pilihan_ganda" },
  { id: "es1", teks_soal: "<p>Jelaskan fotosintesis.</p>", order_num: 2, bobot: 60, jenis_soal: "essay" },
];

function result(
  nama: string,
  pg: { correct: boolean },
  essay: { answered: boolean; text?: string; earned?: number; pending?: boolean }
): ExportResult {
  return {
    session_id: `s-${nama}`,
    nama,
    kelas: "X-A",
    status: "submitted",
    waktu_login: null,
    waktu_selesai: null,
    durasi_menit: 30,
    score: null,
    benar: 0,
    salah: 0,
    kosong: 0,
    has_pending_essay: Boolean(essay.pending),
    infraction_count: 0,
    details: [
      {
        question_id: "pg1",
        question_order: 1,
        is_correct: pg.correct,
        is_answered: true,
        earned_bobot: pg.correct ? 40 : 0,
        max_bobot: 40,
        student_option_id: "o1",
      },
      {
        question_id: "es1",
        question_order: 2,
        is_correct: (essay.earned ?? 0) >= 60,
        is_answered: essay.answered,
        earned_bobot: essay.earned ?? 0,
        max_bobot: 60,
        student_option_id: null,
        pending_grade: Boolean(essay.pending),
        jawaban_teks: essay.text ?? null,
      },
    ],
  };
}

const results = [
  result("Aina", { correct: true }, { answered: true, text: "Tumbuhan membuat makanan\r\ndengan cahaya.", earned: 45 }),
  result("Budi", { correct: false }, { answered: true, text: "=SUM(A1) bukan rumus", pending: true }),
  result("Citra", { correct: true }, { answered: false }),
];

function findRow(sheet: import("exceljs").Worksheet, predicate: (values: unknown[]) => boolean) {
  for (let r = 1; r <= sheet.rowCount; r++) {
    const values = (sheet.getRow(r).values as unknown[]).slice(1);
    if (predicate(values)) return values;
  }
  return null;
}

describe("ekspor Excel — jawaban esai", () => {
  const workbook = buildExamWorkbook({ id: "e1", mapel: "IPA", tipe_ujian: "internal", kkm: 75 }, results, questions, new Map());

  it("kolom esai di Detail Jawaban berisi nilai, bukan B/S", () => {
    const sheet = workbook.getWorksheet("Detail Jawaban")!;
    expect((sheet.getRow(4).values as unknown[]).slice(1)).toEqual(["No", "Nama", "Kelas", "Skor", "Q1", "Q2 (Esai)"]);
    expect(findRow(sheet, (v) => v[1] === "Aina")!.slice(4)).toEqual(["B", "45/60"]);
    expect(findRow(sheet, (v) => v[1] === "Budi")!.slice(4)).toEqual(["S", "Belum dinilai"]);
    expect(findRow(sheet, (v) => v[1] === "Citra")!.slice(4)).toEqual(["B", "-"]);
  });

  it("sheet Jawaban Esai memuat teks jawaban lengkap + nilai + status", () => {
    const sheet = workbook.getWorksheet("Jawaban Esai")!;
    expect(sheet).toBeDefined();
    const aina = findRow(sheet, (v) => v[1] === "Aina")!;
    expect(aina[3]).toBe(2);
    expect(aina[4]).toBe("Jelaskan fotosintesis.");
    expect(aina[5]).toBe("Tumbuhan membuat makanan\ndengan cahaya.");
    expect(aina[6]).toBe(45);
    expect(aina[7]).toBe(60);
    expect(aina[8]).toBe("Dinilai");

    const budi = findRow(sheet, (v) => v[1] === "Budi")!;
    expect(budi[5]).toBe("=SUM(A1) bukan rumus"); // tetap teks, bukan rumus
    expect(budi[6] ?? null).toBeNull();
    expect(budi[8]).toBe("Belum dinilai");

    const citra = findRow(sheet, (v) => v[1] === "Citra")!;
    expect(citra[5]).toBe("-");
    expect(citra[8]).toBe("Tidak dijawab");
  });

  it("Analisis Soal tidak menghitung esai yang belum dinilai sebagai salah", () => {
    const sheet = workbook.getWorksheet("Analisis Soal")!;
    const row = findRow(sheet, (v) => v[1] === "essay")!;
    // [no, tipe, bobot, soal, benar, parsial, salah, kosong, ...]
    expect(row[4]).toBe(0); // benar
    expect(row[5]).toBe(1); // parsial (Aina 45/60)
    expect(row[6]).toBe(0); // salah
    expect(row[7]).toBe(1); // kosong (Citra)
    expect(row[11]).toBe("1 jawaban esai belum dinilai");
  });

  it("tanpa soal esai, sheet Jawaban Esai tidak dibuat", () => {
    const wb = buildExamWorkbook(
      { id: "e2", mapel: "MTK", tipe_ujian: "internal" },
      [],
      [questions[0]],
      new Map()
    );
    expect(wb.getWorksheet("Jawaban Esai")).toBeUndefined();
  });

  it("menghasilkan file xlsx yang bisa dibaca ulang", async () => {
    const buffer = await workbook.xlsx.writeBuffer();
    const ExcelJS = (await import("exceljs")).default;
    const reread = new ExcelJS.Workbook();
    await reread.xlsx.load(buffer as ArrayBuffer);
    expect(reread.getWorksheet("Jawaban Esai")).toBeDefined();
  });
});
