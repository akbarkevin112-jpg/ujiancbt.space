import { describe, it, expect } from "vitest";
import { evaluateQuestionScore, normalizeIsian, type ScoringOption, type ScoringQuestion } from "@/lib/scoring";
import { parseAnswerList } from "@/lib/importers/detect-type";

const q: ScoringQuestion = { id: "q1", bobot: 8, jenis_soal: "isian_singkat" };
const keys = (...teks: string[]): ScoringOption[] =>
  teks.map((t, i) => ({ id: `o${i}`, question_id: "q1", is_correct: true, teks_pilihan: t }));
const nilai = (opts: ScoringOption[], jawaban: string, simpan: number | null = null) =>
  evaluateQuestionScore(q, opts, { question_id: "q1", option_id: null, jawaban_teks: jawaban, jawaban_json: null, nilai_diperoleh: simpan })
    .earnedBobot;

describe("normalizeIsian", () => {
  it("abaikan huruf besar/kecil, spasi berlebih, tanda baca di ujung, dan label tipe soal", () => {
    expect(normalizeIsian("  Poster. ")).toBe("poster");
    expect(normalizeIsian("poster (isian singkat)")).toBe("poster");
    expect(normalizeIsian("Kalimat   perbandingan (Isian Singkat)")).toBe("kalimat perbandingan");
    expect(normalizeIsian("iklan ")).toBe("iklan");
    expect(normalizeIsian(null)).toBe("");
  });

  it("tidak membuang kurung yang memang bagian jawaban", () => {
    expect(normalizeIsian("air (H2O)")).toBe("air (h2o)");
  });
});

describe("isian singkat — kasus nyata ujian Bahasa Indonesia", () => {
  it("kunci tercemar label '(isian singkat)' tetap mencocokkan jawaban siswa", () => {
    expect(nilai(keys("poster (isian singkat)"), "poster")).toBe(8);
    expect(nilai(keys("Perbandingan", "kalimat perbandingan (isian singkat)"), "kalimat perbandingan")).toBe(8);
  });

  it("'iklan' / 'iklan ' cocok dengan kunci 'Iklan'", () => {
    expect(nilai(keys("Iklan"), "iklan")).toBe(8);
    expect(nilai(keys("Iklan"), "iklan ")).toBe(8);
  });

  it("jawaban berbeda tetap salah", () => {
    expect(nilai(keys("poster"), "slogan")).toBe(0);
    expect(nilai(keys("analogi"), "perbandingan dan analogi")).toBe(0);
  });

  it("nilai tersimpan dipakai apa adanya (makanya perlu nilai ulang setelah kunci dibetulkan)", () => {
    expect(nilai(keys("Iklan"), "iklan", 0)).toBe(0);
    expect(nilai(keys("Iklan"), "iklan", null)).toBe(8);
  });
});

describe("parseAnswerList — import kunci isian dari Word", () => {
  it("membuang label tipe soal dan duplikat", () => {
    expect(parseAnswerList("poster (isian singkat)")).toEqual(["poster"]);
    expect(parseAnswerList("Perbandingan | kalimat perbandingan (isian singkat)")).toEqual([
      "Perbandingan",
      "kalimat perbandingan",
    ]);
    expect(parseAnswerList("analogi | Analogi (isian)")).toEqual(["analogi"]);
  });

  it("kurung yang bagian jawaban tetap utuh", () => {
    expect(parseAnswerList("air (H2O)")).toEqual(["air (H2O)"]);
  });
});
