import { describe, it, expect, vi } from "vitest";

// excel-service mengimpor klien Supabase (server) — tidak dipakai buildExamWorkbook.
vi.mock("@/lib/supabase/server", () => ({ createServiceClient: () => ({}) }));

import { buildExamWorkbook, type ExportResult, type OptionRow, type QuestionRow } from "../excel-service";

const questions: QuestionRow[] = [
  { id: "pg1", teks_soal: "<p>Ibu kota Jawa Barat?</p>", order_num: 1, bobot: 20, jenis_soal: "pilihan_ganda" },
  { id: "is1", teks_soal: "<p>Gambar berikut termasuk slogan, iklan, atau poster?</p>", order_num: 2, bobot: 40, jenis_soal: "isian_singkat" },
  { id: "mj1", teks_soal: "<p>Jodohkan.</p>", order_num: 3, bobot: 40, jenis_soal: "menjodohkan" },
];

const options = new Map<string, OptionRow[]>([
  [
    "pg1",
    [
      { id: "a", question_id: "pg1", teks_pilihan: "Bandung", is_correct: true, created_at: "2026-11-25T08:00:00Z" },
      { id: "b", question_id: "pg1", teks_pilihan: "Bogor", is_correct: false, created_at: "2026-11-25T08:00:00Z" },
    ],
  ],
  ["is1", [{ id: "k1", question_id: "is1", teks_pilihan: "poster", is_correct: true, created_at: "2026-11-25T08:00:00Z" }]],
  [
    "mj1",
    [
      { id: "p1", question_id: "mj1", teks_pilihan: "Pohon menyerap CO2|||Fakta", is_correct: true, created_at: "2026-11-25T08:00:00Z" },
      { id: "p2", question_id: "mj1", teks_pilihan: "Menanam pohon itu keren|||Opini", is_correct: true, created_at: "2026-11-25T08:00:00Z" },
    ],
  ],
]);

function result(nama: string, isian: string | null, pasangan: Record<string, string> | null, earnedIsian: number, earnedMj: number): ExportResult {
  return {
    session_id: `s-${nama}`,
    nama,
    kelas: "8",
    status: "submitted",
    waktu_login: null,
    waktu_selesai: null,
    durasi_menit: 30,
    score: null,
    benar: 0,
    salah: 0,
    kosong: 0,
    has_pending_essay: false,
    infraction_count: 0,
    details: [
      { question_id: "pg1", question_order: 1, is_correct: true, is_answered: true, earned_bobot: 20, max_bobot: 20, student_option_id: "a" },
      {
        question_id: "is1",
        question_order: 2,
        is_correct: earnedIsian >= 40,
        is_answered: isian !== null,
        earned_bobot: earnedIsian,
        max_bobot: 40,
        student_option_id: null,
        jawaban_teks: isian,
      },
      {
        question_id: "mj1",
        question_order: 3,
        is_correct: earnedMj >= 40,
        is_answered: pasangan !== null,
        earned_bobot: earnedMj,
        max_bobot: 40,
        student_option_id: null,
        jawaban_json: pasangan,
      },
    ],
  };
}

const results = [
  result("Aina", "poster", { "Pohon menyerap CO2": "Fakta", "Menanam pohon itu keren": "Opini" }, 40, 40),
  result("Budi", "slogan", { "Pohon menyerap CO2": "Fakta", "Menanam pohon itu keren": "Fakta" }, 0, 20),
  result("Citra", null, null, 0, 0),
];

function rowsOf(sheet: import("exceljs").Worksheet) {
  const out: unknown[][] = [];
  for (let r = 5; r <= sheet.rowCount; r++) out.push((sheet.getRow(r).values as unknown[]).slice(1));
  return out;
}

describe("ekspor Excel — jawaban isian & menjodohkan", () => {
  const workbook = buildExamWorkbook({ id: "e1", mapel: "B. Indonesia", tipe_ujian: "internal", kkm: 75 }, results, questions, options);

  it("sheet Jawaban Isian berisi jawaban yang diketik siswa, kunci, dan status", () => {
    const sheet = workbook.getWorksheet("Jawaban Isian")!;
    expect(sheet).toBeTruthy();
    expect((sheet.getRow(4).values as unknown[]).slice(1)).toEqual([
      "No", "Nama", "Kelas", "Soal", "Tipe", "Pertanyaan", "Jawaban Siswa", "Kunci", "Status", "Nilai", "Bobot Maks",
    ]);
    const rows = rowsOf(sheet);
    // 3 siswa × 2 soal (isian + menjodohkan); PG tidak masuk.
    expect(rows).toHaveLength(6);

    const budiIsian = rows.find((r) => r[1] === "Budi" && r[4] === "Isian singkat")!;
    expect(budiIsian[3]).toBe(2);
    expect(budiIsian[6]).toBe("slogan");
    expect(budiIsian[7]).toBe("poster");
    expect(budiIsian[8]).toBe("Salah");

    const budiMj = rows.find((r) => r[1] === "Budi" && r[4] === "Menjodohkan")!;
    expect(budiMj[6]).toBe("Pohon menyerap CO2 -> Fakta\nMenanam pohon itu keren -> Fakta");
    expect(budiMj[8]).toBe("Parsial");

    const citra = rows.find((r) => r[1] === "Citra" && r[4] === "Isian singkat")!;
    expect(citra[6]).toBe("-");
    expect(citra[8]).toBe("Kosong");
  });

  it("sheet Kunci Jawaban memakai kunci dari opsi (bukan 'Belum ada kunci')", () => {
    const sheet = workbook.getWorksheet("Kunci Jawaban")!;
    const rows = rowsOf(sheet);
    expect(rows[0][4]).toBe("A. Bandung");
    expect(rows[1][4]).toBe("poster");
    expect(String(rows[2][4])).toContain("Pohon menyerap CO2 -> Fakta");
  });

  it("legenda Detail Jawaban menunjuk ke sheet Jawaban Isian", () => {
    const sheet = workbook.getWorksheet("Detail Jawaban")!;
    let found = false;
    sheet.eachRow((row) => {
      row.eachCell((cell) => {
        if (String(cell.value ?? "").includes("sheet Jawaban Isian")) found = true;
      });
    });
    expect(found).toBe(true);
  });

  it("ujian tanpa isian/menjodohkan tidak membuat sheet Jawaban Isian", () => {
    const wb = buildExamWorkbook(
      { id: "e2", mapel: "IPA", tipe_ujian: "internal", kkm: 75 },
      [],
      [questions[0]],
      new Map([["pg1", options.get("pg1")!]])
    );
    expect(wb.getWorksheet("Jawaban Isian")).toBeUndefined();
  });
});
