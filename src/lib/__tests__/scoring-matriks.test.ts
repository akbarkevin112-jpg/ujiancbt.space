import { describe, it, expect } from "vitest";
import {
  calculateScore,
  type ScoringQuestion,
  type ScoringOption,
  type ScoringAnswer,
} from "@/lib/scoring";

describe("calculateScore — matriks Benar/Salah", () => {
  const q: ScoringQuestion = { id: "q1", bobot: 100, jenis_soal: "matriks" };
  // is_correct=true berarti kunci "Benar"; false berarti kunci "Salah".
  const options: ScoringOption[] = [
    { id: "o1", question_id: "q1", is_correct: true, teks_pilihan: "Air mendidih pada 100C" },
    { id: "o2", question_id: "q1", is_correct: false, teks_pilihan: "Bumi itu datar" },
    { id: "o3", question_id: "q1", is_correct: true, teks_pilihan: "Matahari adalah bintang" },
  ];

  it("semua baris benar → skor penuh", () => {
    const ans: ScoringAnswer[] = [
      {
        question_id: "q1",
        jawaban_json: {
          "Air mendidih pada 100C": "benar",
          "Bumi itu datar": "salah",
          "Matahari adalah bintang": "benar",
        },
      },
    ];
    expect(calculateScore([q], options, ans).score).toBe(100);
  });

  it("2 dari 3 baris benar → skor parsial", () => {
    const ans: ScoringAnswer[] = [
      {
        question_id: "q1",
        jawaban_json: {
          "Air mendidih pada 100C": "benar",
          "Bumi itu datar": "benar", // salah
          "Matahari adalah bintang": "benar",
        },
      },
    ];
    expect(calculateScore([q], options, ans).score).toBe(Math.round((2 / 3) * 100)); // 67
  });

  it("tidak dijawab → skor 0 & tidak dihitung terjawab", () => {
    const r = calculateScore([q], options, [{ question_id: "q1", jawaban_json: null }]);
    expect(r.score).toBe(0);
    expect(r.answeredCount).toBe(0);
  });

  it("baris tak ada di jawaban dianggap salah (parsial)", () => {
    const ans: ScoringAnswer[] = [
      { question_id: "q1", jawaban_json: { "Air mendidih pada 100C": "benar" } },
    ];
    // hanya 1 dari 3 benar
    expect(calculateScore([q], options, ans).score).toBe(Math.round((1 / 3) * 100)); // 33
  });
});
