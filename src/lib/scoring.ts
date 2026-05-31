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

export interface ScoringQuestion {
  id: string;
  bobot: number;
  jenis_soal: string;
}

export interface ScoringOption {
  id: string;
  question_id: string;
  is_correct: boolean;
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
    };
  }

  // Bangun lookup opsi
  const correctOptionsMap = new Map<string, string[]>();
  const allOptionsMap = new Map<string, ScoringOption[]>();
  for (const opt of options) {
    if (opt.is_correct) {
      const arr = correctOptionsMap.get(opt.question_id) || [];
      arr.push(opt.id);
      correctOptionsMap.set(opt.question_id, arr);
    }
    
    const arrAll = allOptionsMap.get(opt.question_id) || [];
    arrAll.push(opt);
    allOptionsMap.set(opt.question_id, arrAll);
  }

  // Bangun lookup jawaban siswa
  const answerMap = new Map<string, ScoringAnswer>();
  for (const ans of answers) {
    answerMap.set(ans.question_id, ans);
  }

  let earnedBobot = 0;
  let correctCount = 0;
  let answeredCount = 0;
  let totalBobot = 0;
  let hasPendingManualGrade = false;

  for (const q of questions) {
    totalBobot += q.bobot;
    const ans = answerMap.get(q.id);

    // Cek apakah dijawab
    let isAnswered = false;
    if (ans) {
      if ((q.jenis_soal === "pilihan_ganda" || q.jenis_soal === "benar_salah") && ans.option_id) isAnswered = true;
      if (q.jenis_soal === "ganda_kompleks" && Array.isArray(ans.jawaban_json) && ans.jawaban_json.length > 0) isAnswered = true;
      if ((q.jenis_soal === "essay" || q.jenis_soal === "isian_singkat") && ans.jawaban_teks && ans.jawaban_teks.trim() !== "") isAnswered = true;
      if (q.jenis_soal === "menjodohkan" && ans.jawaban_json && typeof ans.jawaban_json === "object" && Object.keys(ans.jawaban_json).length > 0) isAnswered = true;
    }

    if (isAnswered && ans) {
      answeredCount++;

      if (q.jenis_soal === "pilihan_ganda" || q.jenis_soal === "benar_salah") {
        const correctIds = correctOptionsMap.get(q.id) || [];
        if (correctIds.includes(ans.option_id as string)) {
          correctCount++;
          earnedBobot += q.bobot;
        }
      } else if (q.jenis_soal === "ganda_kompleks") {
        const correctIds = correctOptionsMap.get(q.id) || [];
        const studentChoices = ans.jawaban_json as string[];
        
        let correctSelected = 0;
        for (const choice of studentChoices) {
          if (correctIds.includes(choice)) {
            correctSelected++;
          }
        }
        
        if (correctSelected > 0 && correctIds.length > 0) {
          // Bobot parsial
          const partialScore = (correctSelected / correctIds.length) * q.bobot;
          earnedBobot += partialScore;
          if (correctSelected === correctIds.length) {
            correctCount++; // Hanya dihitung "benar" kalau sempurna, tapi tetap dapat bobot
          }
        }
      } else if (q.jenis_soal === "isian_singkat") {
        const opts = allOptionsMap.get(q.id) || [];
        // Extract teks_pilihan from options
        // We know for isian_singkat, all options in DB are valid alternatives and usually is_correct = true, but we'll just check all.
        const validAnswers = opts.map(o => (o as any /* eslint-disable-line @typescript-eslint/no-explicit-any */).teks_pilihan?.trim().toLowerCase()).filter(Boolean);
        const studentAnsText = (ans.jawaban_teks || "").trim().toLowerCase();
        
        if (validAnswers.includes(studentAnsText)) {
          correctCount++;
          earnedBobot += q.bobot;
        }
      } else if (q.jenis_soal === "menjodohkan") {
        const opts = allOptionsMap.get(q.id) || [];
        const studentPairs = ans.jawaban_json as Record<string, string>; // { "Kiri": "Kanan" }
        
        let totalPairs = 0;
        let correctPairs = 0;
        
        for (const opt of opts) {
          const parts = ((opt as any /* eslint-disable-line @typescript-eslint/no-explicit-any */).teks_pilihan || "").split("|||");
          if (parts.length >= 2) {
            const left = parts[0];
            const right = parts[1];
            if (left) {
              totalPairs++;
              if (studentPairs[left] === right) {
                correctPairs++;
              }
            }
          }
        }
        
        if (correctPairs > 0 && totalPairs > 0) {
          const partialScore = (correctPairs / totalPairs) * q.bobot;
          earnedBobot += partialScore;
          if (correctPairs === totalPairs) {
            correctCount++;
          }
        }
      } else if (q.jenis_soal === "essay") {
        if (ans.nilai_diperoleh !== null && ans.nilai_diperoleh !== undefined) {
          // Sudah dikoreksi manual
          earnedBobot += ans.nilai_diperoleh;
        } else {
          // Belum dikoreksi
          hasPendingManualGrade = true;
        }
      }
    }
  }

  // Skor final: (earned / total) * 100
  let score: number | null = totalBobot > 0 ? Math.round((earnedBobot / totalBobot) * 100) : 0;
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
  };
}
