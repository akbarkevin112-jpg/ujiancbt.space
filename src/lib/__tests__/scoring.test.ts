import { describe, it, expect } from "vitest";
import {
  calculateScore,
  type ScoringQuestion,
  type ScoringOption,
  type ScoringAnswer,
} from "@/lib/scoring";

describe("calculateScore", () => {
  // === Helper Factories ===
  const makeQuestion = (id: string, bobot: number): ScoringQuestion => ({
    id,
    bobot,
    jenis_soal: "pilihan_ganda",
  });

  const makeOption = (
    id: string,
    questionId: string,
    isCorrect: boolean
  ): ScoringOption => ({
    id,
    question_id: questionId,
    is_correct: isCorrect,
  });

  const makeAnswer = (
    questionId: string,
    optionId: string | null
  ): ScoringAnswer => ({
    question_id: questionId,
    option_id: optionId,
  });

  // === Test Cases ===

  it("mengembalikan skor 0 jika tidak ada soal", () => {
    const result = calculateScore([], [], []);
    expect(result.score).toBe(0);
    expect(result.totalQuestions).toBe(0);
  });

  it("mengembalikan skor 100 jika semua jawaban benar (bobot merata)", () => {
    const questions = [makeQuestion("q1", 25), makeQuestion("q2", 25), makeQuestion("q3", 25), makeQuestion("q4", 25)];
    const options = [
      makeOption("o1a", "q1", true),
      makeOption("o1b", "q1", false),
      makeOption("o2a", "q2", true),
      makeOption("o2b", "q2", false),
      makeOption("o3a", "q3", true),
      makeOption("o3b", "q3", false),
      makeOption("o4a", "q4", true),
      makeOption("o4b", "q4", false),
    ];
    const answers = [
      makeAnswer("q1", "o1a"),
      makeAnswer("q2", "o2a"),
      makeAnswer("q3", "o3a"),
      makeAnswer("q4", "o4a"),
    ];

    const result = calculateScore(questions, options, answers);
    expect(result.score).toBe(100);
    expect(result.correctCount).toBe(4);
    expect(result.answeredCount).toBe(4);
  });

  it("mengembalikan skor 0 jika semua jawaban salah", () => {
    const questions = [makeQuestion("q1", 50), makeQuestion("q2", 50)];
    const options = [
      makeOption("o1a", "q1", true),
      makeOption("o1b", "q1", false),
      makeOption("o2a", "q2", true),
      makeOption("o2b", "q2", false),
    ];
    const answers = [
      makeAnswer("q1", "o1b"), // salah
      makeAnswer("q2", "o2b"), // salah
    ];

    const result = calculateScore(questions, options, answers);
    expect(result.score).toBe(0);
    expect(result.correctCount).toBe(0);
  });

  it("menghitung skor parsial dengan benar", () => {
    const questions = [makeQuestion("q1", 30), makeQuestion("q2", 30), makeQuestion("q3", 40)];
    const options = [
      makeOption("o1a", "q1", true),
      makeOption("o1b", "q1", false),
      makeOption("o2a", "q2", true),
      makeOption("o2b", "q2", false),
      makeOption("o3a", "q3", true),
      makeOption("o3b", "q3", false),
    ];
    const answers = [
      makeAnswer("q1", "o1a"), // benar (30)
      makeAnswer("q2", "o2b"), // salah (0)
      makeAnswer("q3", "o3a"), // benar (40)
    ];

    const result = calculateScore(questions, options, answers);
    // earned = 30 + 40 = 70, total = 100, skor = 70
    expect(result.score).toBe(70);
    expect(result.correctCount).toBe(2);
    expect(result.earnedBobot).toBe(70);
  });

  it("menangani soal yang tidak dijawab (option_id null)", () => {
    const questions = [makeQuestion("q1", 50), makeQuestion("q2", 50)];
    const options = [
      makeOption("o1a", "q1", true),
      makeOption("o2a", "q2", true),
    ];
    const answers = [
      makeAnswer("q1", "o1a"), // benar
      makeAnswer("q2", null),  // tidak dijawab
    ];

    const result = calculateScore(questions, options, answers);
    expect(result.score).toBe(50);
    expect(result.answeredCount).toBe(1);
    expect(result.correctCount).toBe(1);
  });

  it("menangani skenario tanpa jawaban sama sekali", () => {
    const questions = [makeQuestion("q1", 50), makeQuestion("q2", 50)];
    const options = [
      makeOption("o1a", "q1", true),
      makeOption("o2a", "q2", true),
    ];

    const result = calculateScore(questions, options, []);
    expect(result.score).toBe(0);
    expect(result.answeredCount).toBe(0);
  });

  it("menghitung dengan bobot tidak merata", () => {
    const questions = [makeQuestion("q1", 10), makeQuestion("q2", 90)];
    const options = [
      makeOption("o1a", "q1", true),
      makeOption("o1b", "q1", false),
      makeOption("o2a", "q2", true),
      makeOption("o2b", "q2", false),
    ];

    // Hanya soal ringan yang benar
    const answers1 = [makeAnswer("q1", "o1a"), makeAnswer("q2", "o2b")];
    const result1 = calculateScore(questions, options, answers1);
    expect(result1.score).toBe(10); // 10/100 * 100

    // Hanya soal berat yang benar
    const answers2 = [makeAnswer("q1", "o1b"), makeAnswer("q2", "o2a")];
    const result2 = calculateScore(questions, options, answers2);
    expect(result2.score).toBe(90); // 90/100 * 100
  });

  it("skor disimpan 2 desimal, tidak dibulatkan ke bilangan bulat", () => {
    // 1 benar dari 3 soal bobot sama = 33.333... -> 33.33
    const questions = [makeQuestion("q1", 1), makeQuestion("q2", 1), makeQuestion("q3", 1)];
    const options = [
      makeOption("o1a", "q1", true),
      makeOption("o2a", "q2", true),
      makeOption("o3a", "q3", true),
    ];
    const answers = [makeAnswer("q1", "o1a")];

    const result = calculateScore(questions, options, answers);
    expect(result.score).toBe(33.33);
  });

  it("nilai .5 tidak dibulatkan naik melewati KKM", () => {
    // 40 soal @2.5: benar 33 → 82.5 (dulu tersimpan 83); benar 29.8 bobot → 74.5 (dulu 75).
    const questions = Array.from({ length: 40 }, (_, i) => makeQuestion(`q${i}`, 2.5));
    const options = questions.map((q) => makeOption(`o-${q.id}`, q.id, true));
    const answers = questions.slice(0, 33).map((q) => makeAnswer(q.id, `o-${q.id}`));
    expect(calculateScore(questions, options, answers).score).toBe(82.5);

    const half = [makeQuestion("a", 74.5), makeQuestion("b", 25.5)];
    const halfOptions = [makeOption("oa", "a", true), makeOption("ob", "b", true)];
    expect(calculateScore(half, halfOptions, [makeAnswer("a", "oa")]).score).toBe(74.5);
  });

  it("menggunakan nilai_diperoleh tersimpan untuk breakdown hasil", () => {
    const questions = [makeQuestion("q1", 100)];
    const answers: ScoringAnswer[] = [
      {
        question_id: "q1",
        option_id: null,
        nilai_diperoleh: 100,
      },
    ];

    const result = calculateScore(questions, [], answers);

    expect(result.score).toBe(100);
    expect(result.correctCount).toBe(1);
    expect(result.answeredCount).toBe(1);
    expect(result.details[0]).toMatchObject({
      question_id: "q1",
      isAnswered: true,
      isCorrect: true,
      earnedBobot: 100,
    });
  });

  it("tidak menampilkan skor 100 sebagai kosong ketika jawaban punya nilai penuh", () => {
    const questions = [makeQuestion("q1", 100)];
    const answers: ScoringAnswer[] = [
      {
        question_id: "q1",
        jawaban_teks: "",
        jawaban_json: null,
        nilai_diperoleh: 100,
      },
    ];

    const result = calculateScore(questions, [], answers);
    const kosong = result.totalQuestions - result.answeredCount;
    const salah = result.answeredCount - result.correctCount;

    expect(result.score).toBe(100);
    expect(result.correctCount).toBe(1);
    expect(salah).toBe(0);
    expect(kosong).toBe(0);
  });

  it("menghitung isian singkat dari teks opsi saat rekap hasil", () => {
    const questions: ScoringQuestion[] = [
      { id: "q1", bobot: 100, jenis_soal: "isian_singkat" },
    ];
    const options: ScoringOption[] = [
      {
        id: "o1",
        question_id: "q1",
        is_correct: true,
        teks_pilihan: "Bandung",
      },
    ];
    const answers: ScoringAnswer[] = [
      {
        question_id: "q1",
        jawaban_teks: "bandung",
      },
    ];

    const result = calculateScore(questions, options, answers);

    expect(result.score).toBe(100);
    expect(result.correctCount).toBe(1);
    expect(result.answeredCount).toBe(1);
  });

  it("re-normalisasi saat soal dikeluarkan dari penilaian (skor = earned/total atas sisa)", () => {
    const questions = [makeQuestion("q1", 1), makeQuestion("q2", 1), makeQuestion("q3", 1)];
    const options = [
      makeOption("o1a", "q1", true), makeOption("o1b", "q1", false),
      makeOption("o2a", "q2", true), makeOption("o2b", "q2", false),
      makeOption("o3a", "q3", true), makeOption("o3b", "q3", false),
    ];
    // Siswa benar q1 & q2, salah q3.
    const answers = [makeAnswer("q1", "o1a"), makeAnswer("q2", "o2a"), makeAnswer("q3", "o3b")];

    // Semua 3 soal dinilai → 2/3 = 66.67.
    expect(calculateScore(questions, options, answers).score).toBe(66.67);

    // q3 (yang salah) dikeluarkan → dinilai atas 2 soal → 2/2 = 100.
    const tanpaQ3 = questions.filter((q) => q.id !== "q3");
    expect(calculateScore(tanpaQ3, options, answers).score).toBe(100);
    expect(calculateScore(tanpaQ3, options, answers).totalQuestions).toBe(2);

    // q1 (yang benar) dikeluarkan → 1 benar dari 2 sisa → 50.
    const tanpaQ1 = questions.filter((q) => q.id !== "q1");
    expect(calculateScore(tanpaQ1, options, answers).score).toBe(50);
  });
});
