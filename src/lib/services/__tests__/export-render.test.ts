import { describe, it, expect } from "vitest";
import { generateExamPdfBuffer } from "../pdf-service";
import { generateExamWordBuffer } from "../docx-service";
import type { ReportModel } from "../report-model";

function dummyModel(): ReportModel {
  return {
    generatedAt: new Date("2026-06-05T08:00:00Z").toISOString(),
    exportedBy: "Budi Guru",
    school: { nama: "SRMA 14 Bandung Barat" },
    exam: {
      mapel: "Matematika",
      kategoriLabel: "Sumatif Tengah Semester",
      tipe_ujian: "internal",
      waktuMulai: "2026-06-05T08:30:00Z",
      waktuSelesai: "2026-06-05T10:00:00Z",
      kkm: 75,
    },
    stats: {
      peserta: 3,
      selesai: 3,
      dinilai: 3,
      belumDinilai: 0,
      rataRata: 70,
      median: 72,
      tertinggi: 88,
      terendah: 50,
      tuntas: 2,
      remedial: 1,
      pendingEssay: 0,
      pelanggaran: 1,
    },
    students: [
      { rank: 1, session_id: "s1", nama: "Aina", kelas: "X-A", statusLabel: "Dikumpulkan", score: 88, benar: 22, salah: 3, kosong: 0, infraction_count: 0, ketLabel: "Tuntas" },
      { rank: 2, session_id: "s2", nama: "Budi", kelas: "X-A", statusLabel: "Dikumpulkan", score: 72, benar: 18, salah: 7, kosong: 0, infraction_count: 1, ketLabel: "Belum dinilai" },
      { rank: 3, session_id: "s3", nama: "Citra", kelas: "X-B", statusLabel: "Waktu Habis", score: 50, benar: 12, salah: 10, kosong: 3, infraction_count: 0, ketLabel: "Remedial" },
      { rank: 0, noLabel: "4", session_id: "tidak-ikut:X-B:Dodi", nama: "Dodi", kelas: "X-B", statusLabel: "Tidak ikut", score: null, benar: null, salah: null, kosong: null, infraction_count: 0, ketLabel: "Tidak ikut" },
    ],
    studentOrderTitle: "urut nomor absen",
    perClass: [
      { kelas: "X-A", jumlah: 2, rataRata: 80, tuntas: 2, remedial: 0 },
      { kelas: "X-B", jumlah: 1, rataRata: 50, tuntas: 0, remedial: 1 },
    ],
    questions: [
      { order: 1, teks: "Berapa 2+2?", bobot: 4, jenis: "pilihan_ganda", benar: 3, dijawab: 3, persenBenar: 100, difficulty: "Mudah" },
      { order: 2, teks: "Akar dari 144?", bobot: 4, jenis: "isian_singkat", benar: 1, dijawab: 3, persenBenar: 33, difficulty: "Sulit" },
    ],
    answerKey: [
      { order: 1, teks: "Berapa 2+2?", jenis: "pilihan_ganda", kunci: "4" },
      { order: 2, teks: "Akar dari 144?", jenis: "isian_singkat", kunci: "12" },
    ],
    distribution: [
      { label: "0–20", count: 0 },
      { label: "21–40", count: 0 },
      { label: "41–60", count: 1 },
      { label: "61–80", count: 1 },
      { label: "81–100", count: 1 },
    ],
  };
}

describe("export renderers", () => {
  // Render PDF bisa >5 detik saat seluruh suite berjalan paralel.
  it("menghasilkan PDF yang valid", { timeout: 20000 }, async () => {
    const buf = await generateExamPdfBuffer(dummyModel(), { includeSignature: true });
    expect(buf.length).toBeGreaterThan(800);
    // Header PDF: "%PDF"
    expect(buf.subarray(0, 4).toString("latin1")).toBe("%PDF");
  });

  it("menghasilkan Word yang valid", async () => {
    const buf = await generateExamWordBuffer(dummyModel(), { includeSignature: true });
    expect(buf.length).toBeGreaterThan(800);
    // .docx = arsip ZIP → mulai "PK"
    expect(buf.subarray(0, 2).toString("latin1")).toBe("PK");
  });

  it("aman saat tanpa peserta/soal", async () => {
    const m = dummyModel();
    const empty: ReportModel = {
      ...m,
      stats: { ...m.stats, peserta: 0, selesai: 0, dinilai: 0, belumDinilai: 0, rataRata: null, median: null, tertinggi: null, terendah: null, tuntas: 0, remedial: 0, pendingEssay: 0, pelanggaran: 0 },
      students: [],
      perClass: [],
      questions: [],
      answerKey: [],
      distribution: m.distribution.map((d) => ({ ...d, count: 0 })),
    };
    const pdf = await generateExamPdfBuffer(empty);
    const docx = await generateExamWordBuffer(empty);
    expect(pdf.subarray(0, 4).toString("latin1")).toBe("%PDF");
    expect(docx.subarray(0, 2).toString("latin1")).toBe("PK");
  });
});
