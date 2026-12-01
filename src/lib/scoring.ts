/**
 * Fungsi scoring murni — menghitung skor ujian berdasarkan jawaban siswa.
 *
 * Logika:
 * 1. Untuk setiap soal, cek apakah siswa memilih opsi yang `is_correct === true`.
 * 2. Jika benar, tambahkan bobot soal ke skor mentah (raw score).
 * 3. Skor final = (raw score / total bobot) * 100, dibulatkan ke bilangan bulat.
 *
 * Fungsi ini TIDAK mengakses database — murni komputasi.
 * Cocok untuk unit testing.
 */

import { hasAnswerPayload } from "./answers";

export interface ScoringQuestion {
  id: string;
  bobot: number;
  jenis_soal: string;
}

export interface ScoringOption {
  id: string;
  question_id: string;
  is_correct: boolean;
  teks_pilihan?: string | null;
}

export interface ScoringAnswer {
  question_id: string;
  option_id?: string | null;
  jawaban_teks?: string | null;
  jawaban_json?: any /* eslint-disable-line @typescript-eslint/no-explicit-any */ | null;
  nilai_diperoleh?: number | null;
}

export interface ScoringResult {
  /** Skor final 0-100, bernilai null jika butuh koreksi manual */
  score: number | null;
  correctCount: number;
  answeredCount: number;
  totalQuestions: number;
  totalBobot: number;
  earnedBobot: number;
  hasPendingManualGrade: boolean;
  details: ScoringQuestionResult[];
}

export interface ScoringQuestionResult {
  question_id: string;
  isAnswered: boolean;
  isCorrect: boolean;
  earnedBobot: number;
  maxBobot: number;
  hasPendingManualGrade: boolean;
}

function hasAnswerValue(answer: ScoringAnswer | undefined) {
  if (!answer) return false;
  // Payload jawaban (sumber tunggal) ATAU sudah punya nilai (mis. esai yang
  // dinilai manual walau teks kosong) — aturan khusus scoring.
  if (hasAnswerPayload(answer)) return true;
  return answer.nilai_diperoleh !== null && answer.nilai_diperoleh !== undefined;
}

/** Nilai 0–100 dengan maksimal 2 desimal (82.5, 82.33). */
export function roundScore(value: number) {
  if (!Number.isFinite(value)) return 0;
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

function clampScore(value: number, max: number) {
  if (!Number.isFinite(value)) return 0;
  return Math.max(0, Math.min(value, max));
}

function isFullyCorrect(earnedBobot: number, maxBobot: number) {
  return maxBobot > 0 && earnedBobot >= maxBobot - 0.000001;
}

function buildOptionMaps(options: ScoringOption[]) {
  const correctOptionsMap = new Map<string, string[]>();
  const allOptionsMap = new Map<string, ScoringOption[]>();

  for (const option of options) {
    if (option.is_correct) {
      const correctOptions = correctOptionsMap.get(option.question_id) ?? [];
      correctOptions.push(option.id);
      correctOptionsMap.set(option.question_id, correctOptions);
    }

    const allOptions = allOptionsMap.get(option.question_id) ?? [];
    allOptions.push(option);
    allOptionsMap.set(option.question_id, allOptions);
  }

  return { correctOptionsMap, allOptionsMap };
}

function getSavedEarnedBobot(answer: ScoringAnswer | undefined, maxBobot: number) {
  if (answer?.nilai_diperoleh === null || answer?.nilai_diperoleh === undefined) {
    return null;
  }

  return clampScore(answer.nilai_diperoleh, maxBobot);
}

/** Label tipe soal yang kadang ikut tertulis di kunci, mis. "poster (isian singkat)". */
const ISIAN_TYPE_LABEL = /\s*\((?:isian(?:\s+singkat)?|jawaban\s+singkat|singkat)\)\s*$/i;

/**
 * Normalisasi jawaban isian singkat untuk dibandingkan: huruf kecil, label tipe
 * soal "(isian singkat)" dibuang, spasi dirapikan, tanda baca di ujung diabaikan.
 * "Poster." / " poster " / "poster (isian singkat)" → "poster".
 */
export function normalizeIsian(text: string | null | undefined): string {
  return String(text ?? "")
    .replace(/ /g, " ")
    .replace(ISIAN_TYPE_LABEL, "")
    .replace(/\s+/g, " ")
    .trim()
    .replace(/[.,;:!?]+$/, "")
    .trim()
    .toLowerCase();
}

export function evaluateQuestionScore(
  question: ScoringQuestion,
  options: ScoringOption[],
  answer: ScoringAnswer | undefined
): ScoringQuestionResult {
  const isAnswered = hasAnswerValue(answer);
  if (!isAnswered || !answer) {
    return {
      question_id: question.id,
      isAnswered: false,
      isCorrect: false,
      earnedBobot: 0,
      maxBobot: question.bobot,
      hasPendingManualGrade: false,
    };
  }

  if (question.jenis_soal === "essay") {
    const savedEarnedBobot = getSavedEarnedBobot(answer, question.bobot);
    return {
      question_id: question.id,
      isAnswered: true,
      isCorrect: savedEarnedBobot !== null && isFullyCorrect(savedEarnedBobot, question.bobot),
      earnedBobot: savedEarnedBobot ?? 0,
      maxBobot: question.bobot,
      hasPendingManualGrade: savedEarnedBobot === null,
    };
  }

  const savedEarnedBobot = getSavedEarnedBobot(answer, question.bobot);
  let earnedBobot = 0;

  if (question.jenis_soal === "pilihan_ganda" || question.jenis_soal === "benar_salah") {
    const correctIds = options.filter((option) => option.is_correct).map((option) => option.id);
    if (answer.option_id && correctIds.includes(answer.option_id)) {
      earnedBobot = question.bobot;
    }
  } else if (question.jenis_soal === "ganda_kompleks") {
    const correctIds = options.filter((option) => option.is_correct).map((option) => option.id);
    const studentChoices = Array.isArray(answer.jawaban_json) ? answer.jawaban_json : [];
    const correctSelected = studentChoices.filter((choice) => correctIds.includes(String(choice))).length;

    if (correctSelected > 0 && correctIds.length > 0) {
      earnedBobot = (correctSelected / correctIds.length) * question.bobot;
    }
  } else if (question.jenis_soal === "isian_singkat") {
    const validAnswers = options.map((option) => normalizeIsian(option.teks_pilihan)).filter(Boolean);
    const studentText = normalizeIsian(answer.jawaban_teks);

    if (studentText && validAnswers.includes(studentText)) {
      earnedBobot = question.bobot;
    }
  } else if (question.jenis_soal === "menjodohkan") {
    const studentPairs =
      answer.jawaban_json && typeof answer.jawaban_json === "object" && !Array.isArray(answer.jawaban_json)
        ? (answer.jawaban_json as Record<string, string>)
        : {};
    let totalPairs = 0;
    let correctPairs = 0;

    for (const option of options) {
      const [left, right] = (option.teks_pilihan ?? "").split("|||");
      if (!left || right === undefined) continue;
      totalPairs++;
      if (studentPairs[left] === right) {
        correctPairs++;
      }
    }

    if (correctPairs > 0 && totalPairs > 0) {
      earnedBobot = (correctPairs / totalPairs) * question.bobot;
    }
  } else if (question.jenis_soal === "matriks") {
    // Matriks Benar/Salah: tiap opsi = pernyataan, is_correct=true berarti
    // kunci "Benar". Jawaban siswa: { [pernyataan]: "benar" | "salah" }.
    const studentMap =
      answer.jawaban_json && typeof answer.jawaban_json === "object" && !Array.isArray(answer.jawaban_json)
        ? (answer.jawaban_json as Record<string, string>)
        : {};
    let totalRows = 0;
    let correctRows = 0;

    for (const option of options) {
      const stmt = (option.teks_pilihan ?? "").trim();
      if (!stmt) continue;
      totalRows++;
      const expected = option.is_correct ? "benar" : "salah";
      if (String(studentMap[stmt] ?? "").toLowerCase() === expected) {
        correctRows++;
      }
    }

    if (correctRows > 0 && totalRows > 0) {
      earnedBobot = (correctRows / totalRows) * question.bobot;
    }
  }

  const finalEarnedBobot = savedEarnedBobot !== null ? savedEarnedBobot : clampScore(earnedBobot, question.bobot);

  return {
    question_id: question.id,
    isAnswered: true,
    isCorrect: isFullyCorrect(finalEarnedBobot, question.bobot),
    earnedBobot: finalEarnedBobot,
    maxBobot: question.bobot,
    hasPendingManualGrade: false,
  };
}

export function calculateScore(
  questions: ScoringQuestion[],
  options: ScoringOption[],
  answers: ScoringAnswer[]
): ScoringResult {
  if (questions.length === 0) {
    return {
      score: 0,
      correctCount: 0,
      answeredCount: 0,
      totalQuestions: 0,
      totalBobot: 0,
      earnedBobot: 0,
      hasPendingManualGrade: false,
      details: [],
    };
  }

  const { allOptionsMap } = buildOptionMaps(options);
  const answerMap = new Map<string, ScoringAnswer>();
  for (const answer of answers) {
    answerMap.set(answer.question_id, answer);
  }

  const details = questions.map((question) =>
    evaluateQuestionScore(question, allOptionsMap.get(question.id) ?? [], answerMap.get(question.id))
  );

  let earnedBobot = 0;
  let correctCount = 0;
  let answeredCount = 0;
  let totalBobot = 0;
  let hasPendingManualGrade = false;

  for (const detail of details) {
    totalBobot += detail.maxBobot;
    earnedBobot += detail.earnedBobot;
    if (detail.isAnswered) {
      answeredCount++;
    }
    if (detail.isCorrect) {
      correctCount++;
    }
    if (detail.hasPendingManualGrade) {
      hasPendingManualGrade = true;
    }
  }

  // Skor final: (earned / total) * 100, 2 desimal (kolom student_sessions.score =
  // numeric(5,2)). Tidak dibulatkan ke bilangan bulat supaya 74,5 tidak terbaca
  // 75 (Tuntas) dan 82,5 tidak tersimpan 83.
  let score: number | null = totalBobot > 0 ? roundScore((earnedBobot / totalBobot) * 100) : 0;
  if (hasPendingManualGrade) {
    score = null;
  }

  return {
    score,
    correctCount,
    answeredCount,
    totalQuestions: questions.length,
    totalBobot,
    earnedBobot,
    hasPendingManualGrade,
    details,
  };
}
