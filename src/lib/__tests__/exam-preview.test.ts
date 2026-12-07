import { describe, it, expect } from "vitest";
import { buildPreviewPayload } from "@/lib/exam-preview";
import type { Exam, FullExamQuestion } from "@/types";

const NOW = new Date("2026-10-08T03:00:00Z").getTime();

const exam = (over: Partial<Exam> = {}): Exam => ({
  id: "exam-1",
  created_by: "u1",
  mapel: "UTS Fisika",
  token: "ABC123",
  tipe_ujian: "internal",
  link_eksternal: null,
  waktu_mulai: "2026-10-01T01:00:00Z",
  waktu_selesai: "2026-10-01T02:30:00Z",
  durasi_minimal_tombol_selesai: 30,
  acak_soal: true,
  acak_opsi: false,
  soal_per_halaman: 2,
  created_at: "2026-09-30T00:00:00Z",
  updated_at: "2026-09-30T00:00:00Z",
  ...over,
});

const question = (id: string): FullExamQuestion => ({
  id,
  exam_id: "exam-1",
  teks_soal: `Soal ${id}`,
  gambar: null,
  bobot: 3,
  jenis_soal: "pilihan_ganda",
  order_num: 1,
  terikat_sebelumnya: false,
  created_at: "2026-09-30T00:00:00Z",
  options: [
    { id: `${id}-a`, question_id: id, teks_pilihan: "A", gambar: null, is_correct: true, created_at: "x" },
    { id: `${id}-b`, question_id: id, teks_pilihan: "B", gambar: null, is_correct: false, created_at: "x" },
  ],
} as FullExamQuestion);

describe("buildPreviewPayload", () => {
  it("timer mulai sekarang dengan durasi = jendela ujian asli (90 menit)", () => {
    const p = buildPreviewPayload(exam(), [question("q1")], NOW);
    expect(new Date(p.exam.waktu_selesai).getTime() - NOW).toBe(90 * 60_000);
    expect(new Date(p.exam.waktu_mulai).getTime()).toBeLessThan(NOW);
    expect(p.serverTime).toBe(new Date(NOW).toISOString());
  });

  it("mode durasi per siswa: timer = durasi per siswa, bukan jendela mulai", () => {
    const p = buildPreviewPayload(exam({ durasi_per_siswa: 45 }), [question("q1")], NOW);
    expect(new Date(p.exam.waktu_selesai).getTime() - NOW).toBe(45 * 60_000);
  });

  it("tombol Kumpulkan langsung tersedia (durasi minimal diabaikan)", () => {
    expect(buildPreviewPayload(exam(), [], NOW).exam.durasi_minimal_tombol_selesai).toBe(0);
  });

  it("kunci jawaban dibuang dari opsi, persis seperti yang diterima siswa", () => {
    const p = buildPreviewPayload(exam(), [question("q1")], NOW);
    for (const opt of p.questions[0].options) {
      expect(opt).not.toHaveProperty("is_correct");
    }
  });

  it("setelan soal per halaman ikut terbawa", () => {
    expect(buildPreviewPayload(exam(), [], NOW).exam.soal_per_halaman).toBe(2);
    expect(buildPreviewPayload(exam({ soal_per_halaman: undefined }), [], NOW).exam.soal_per_halaman).toBe(1);
  });

  it("jendela waktu tidak valid → default 120 menit", () => {
    const p = buildPreviewPayload(exam({ waktu_selesai: "2026-10-01T00:00:00Z" }), [], NOW);
    expect(new Date(p.exam.waktu_selesai).getTime() - NOW).toBe(120 * 60_000);
  });

  it("sesi pratinjau bersih: tidak terkunci, tanpa jawaban tersimpan", () => {
    const p = buildPreviewPayload(exam(), [question("q1")], NOW);
    expect(p.session).toMatchObject({ locked: false, resumed: false, status: "in_progress" });
    expect(p.savedAnswers).toEqual({});
  });
});
