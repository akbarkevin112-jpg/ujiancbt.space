import { describe, it, expect, vi } from "vitest";

vi.mock("@/lib/supabase/server", () => ({ createServiceClient: () => ({}) }));

import { buildExamWorkbook, generateExamExcelBuffer, type ExportResult, type QuestionRow } from "../excel-service";
import type { RosterEntry } from "@/lib/student-order";

const questions: QuestionRow[] = [
  { id: "q1", teks_soal: "Soal 1", order_num: 1, bobot: 100, jenis_soal: "pilihan_ganda" },
];

function result(nama: string, kelas: string, score: number | null): ExportResult {
  return {
    session_id: `s-${nama}`,
    nama,
    kelas,
    status: "submitted",
    waktu_login: null,
    waktu_selesai: null,
    durasi_menit: 30,
    score,
    benar: score === null ? 0 : score >= 50 ? 1 : 0,
    salah: score === null ? 0 : score >= 50 ? 0 : 1,
    kosong: 0,
    has_pending_essay: false,
    infraction_count: 0,
    details: [],
  };
}

const roster: RosterEntry[] = [
  { kelas: "IX A", nama: "Zaki", no_absen: 1 },
  { kelas: "IX A", nama: "Andi", no_absen: 2 },
  { kelas: "IX A", nama: "Budi", no_absen: 3 },
];
const results = [result("Andi", "IX A", 90), result("Zaki", "IX A", 40)];
const exam = { id: "e1", mapel: "IPA", tipe_ujian: "internal", kkm: 75 };

function sheetRows(sheet: import("exceljs").Worksheet) {
  const rows: unknown[][] = [];
  sheet.eachRow((row) => rows.push((row.values as unknown[]).slice(1)));
  return rows;
}

describe("ekspor — urutan siswa", () => {
  it("sheet Daftar Nilai urut nomor absen + siswa tidak ikut", () => {
    const wb = buildExamWorkbook(exam, results, questions, new Map(), undefined, { mode: "absen", roster });
    expect(wb.worksheets.map((s) => s.name).slice(0, 3)).toEqual(["Ringkasan", "Daftar Nilai", "Rekap Nilai"]);
    const rows = sheetRows(wb.getWorksheet("Daftar Nilai")!);
    expect(String(rows[0][0])).toContain("Urutan: Nomor absen");
    const divider = rows.find((r) => String(r[0]).startsWith("KELAS"))!;
    expect(String(divider[0])).toBe("KELAS IX A  ·  2 ikut ujian  ·  1 tidak ikut");
    const students = rows.filter((r) => typeof r[0] === "number").map((r) => [r[1], r[2], r[5]]);
    expect(students).toEqual([
      [1, "Zaki", "Remedial"],
      [2, "Andi", "Tuntas"],
      [3, "Budi", "Tidak ikut"],
    ]);
  });

  it("mode nama mengurutkan A–Z, sheet per siswa ikut urutan yang sama", () => {
    const wb = buildExamWorkbook(exam, results, questions, new Map(), undefined, { mode: "nama", roster });
    const daftar = sheetRows(wb.getWorksheet("Daftar Nilai")!).filter((r) => typeof r[0] === "number").map((r) => r[2]);
    expect(daftar).toEqual(["Andi", "Budi", "Zaki"]);
    const detail = sheetRows(wb.getWorksheet("Detail Jawaban")!).filter((r) => typeof r[0] === "number").map((r) => r[1]);
    expect(detail).toEqual(["Andi", "Zaki"]);
  });

  it("Rekap Nilai tetap peringkat apa pun urutannya", () => {
    const wb = buildExamWorkbook(exam, results, questions, new Map(), undefined, { mode: "absen", roster });
    const recap = sheetRows(wb.getWorksheet("Rekap Nilai")!).filter((r) => typeof r[0] === "number").map((r) => r[2]);
    expect(recap).toEqual(["Andi", "Zaki"]);
  });

  it("CSV memuat kolom No Absen dan siswa yang tidak ikut", async () => {
    const buf = await generateExamExcelBuffer(exam, results, "csv", undefined, { mode: "absen", roster });
    const lines = buf.toString("utf8").replace(/^﻿/, "").split("\r\n");
    expect(lines[0].startsWith('"No","No Absen","Nama","Kelas","Status"')).toBe(true);
    expect(lines.slice(1).map((l) => l.split(",").slice(1, 3).join(","))).toEqual([
      '"1","Zaki"',
      '"2","Andi"',
      '"3","Budi"',
    ]);
    expect(lines[3]).toContain('"Tidak ikut"');
  });

  it("tanpa roster: tetap jalan, catatan mengarahkan ke menu Roster", () => {
    const wb = buildExamWorkbook(exam, results, questions, new Map());
    const rows = sheetRows(wb.getWorksheet("Daftar Nilai")!);
    expect(rows.filter((r) => typeof r[0] === "number").map((r) => [r[1], r[2]])).toEqual([
      ["-", "Andi"],
      ["-", "Zaki"],
    ]);
    expect(rows.some((r) => String(r[0]).includes("Belum ada roster"))).toBe(true);
  });
});
