"use server";

import { createClient, createServiceClient } from "@/lib/supabase/server";
import { getActiveUser } from "@/lib/auth";
import { teacherHasResultGrant, decideExamAccess } from "@/lib/exam-access";
import { calculateScore, type ScoringQuestion, type ScoringOption, type ScoringAnswer } from "@/lib/scoring";
import { selectAllRows } from "@/lib/supabase/select-all";
import { STUDENT_STATUS_VALUES, type StudentStatus } from "@/types";

export interface StudentResultDetail {
  question_id: string;
  question_order: number;
  is_correct: boolean;
  is_answered: boolean;
  is_doubt: boolean;
  earned_bobot: number;
  max_bobot: number;
  student_option_id: string | null;
  correct_option_id: string | null;
  /** Esai sudah dijawab tetapi belum dinilai guru. */
  pending_grade?: boolean;
  /** Teks jawaban esai/isian (hanya bila diminta lewat `includeAnswerText`, mis. ekspor Excel). */
  jawaban_teks?: string | null;
  /** Jawaban terstruktur menjodohkan/matriks/ganda kompleks (hanya bila `includeAnswerText`). */
  jawaban_json?: unknown;
}

export interface StudentResult {
  session_id: string;
  nama: string;
  kelas: string;
  status: StudentStatus;
  waktu_login: string;
  waktu_selesai: string | null;
  durasi_menit: number | null;
  score: number | null;
  benar: number;
  salah: number;
  kosong: number;
  has_pending_essay: boolean;
  infraction_count: number;
  /** Jumlah percobaan (1 = tidak mengulang). Nilai yang tersimpan = tertinggi. */
  attempts?: number;
  details: StudentResultDetail[];
}

function normalizeStudentStatus(status: string | null | undefined): StudentStatus {
  return STUDENT_STATUS_VALUES.includes(status as StudentStatus)
    ? (status as StudentStatus)
    : "login";
}

export interface ExamResultsPayload {
  exam: {
    id: string;
    mapel: string;
    tipe_ujian: string;
    kkm: number;
    kategori?: string | null;
    created_by: string | null;
    institution_id: string | null;
    waktu_mulai?: string | null;
    waktu_selesai?: string | null;
  };
  results: StudentResult[];
}

/** Tipe soal yang jawabannya teks/terstruktur (bukan satu option_id). */
const TEXT_ANSWER_TYPES = new Set(["essay", "isian_singkat", "menjodohkan", "matriks", "ganda_kompleks"]);

export async function getExamResults(
  examId: string,
  opts: { includeAnswerText?: boolean } = {}
): Promise<{ data?: ExamResultsPayload; error?: string }> {
  const session = await getActiveUser();
  if (!session) {
    return { error: "Akses ditolak" };
  }

  const supabase = await createClient();
  const { data: exam, error: examErr } = await supabase
    .from("exams")
    .select("id, mapel, tipe_ujian, kategori, created_by, institution_id, waktu_mulai, waktu_selesai")
    .eq("id", examId)
    .single();

  if (examErr || !exam) {
    return { error: "Ujian tidak ditemukan" };
  }

  // Gerbang tunggal (fail-closed) — lihat src/lib/exam-access.ts.
  const hasGrant =
    session.profile.role === "teacher" && exam.created_by !== session.user.id
      ? await teacherHasResultGrant(examId, session.user.id)
      : false;
  const allowed = decideExamAccess(
    { role: session.profile.role, userId: session.user.id, institutionId: session.profile.institution_id ?? null },
    { created_by: exam.created_by, institution_id: exam.institution_id },
    hasGrant,
    "results"
  );
  if (!allowed) {
    return { error: "Anda tidak memiliki akses ke ujian ini" };
  }

  // KKM defensif: kolom mungkin belum ada (migrasi belum dijalankan) → default 75.
  let kkm = 75;
  try {
    const { data: kkmRow } = await supabase.from("exams").select("kkm").eq("id", examId).maybeSingle();
    const v = Number(kkmRow?.kkm);
    if (Number.isFinite(v)) kkm = v;
  } catch (e) {
    console.error("Baca KKM dilewati (default 75):", e);
  }

  const examPayload = {
    id: exam.id,
    mapel: exam.mapel,
    tipe_ujian: exam.tipe_ujian,
    kkm,
    kategori: exam.kategori ?? null,
    created_by: exam.created_by ?? null,
    institution_id: exam.institution_id ?? null,
    waktu_mulai: exam.waktu_mulai,
    waktu_selesai: exam.waktu_selesai,
  };

  if (exam.tipe_ujian === "external") {
    return {
      data: {
        exam: examPayload,
        results: [],
      },
    };
  }

  const serviceClient = createServiceClient();

  // Ambil semua soal
  const { data: questions, error: questionsError } = await serviceClient
    .from("questions")
    .select("id, order_num, bobot, jenis_soal")
    .eq("exam_id", examId)
    .order("order_num", { ascending: true });

  if (questionsError) {
    console.error("Gagal mengambil soal hasil ujian:", questionsError);
    return { error: "Gagal mengambil soal hasil ujian" };
  }

  // Soal yang DIKELUARKAN dari penilaian (defensif: kolom mungkin belum dimigrasi).
  const excludedIds = new Set<string>();
  {
    const { data: exRows, error: exErr } = await serviceClient
      .from("questions")
      .select("id")
      .eq("exam_id", examId)
      .eq("excluded_from_scoring", true);
    if (!exErr) for (const r of exRows || []) excludedIds.add(r.id);
  }

  // Hanya soal yang dinilai. calculateScore = earned/total → re-normalisasi otomatis
  // atas soal tersisa saat ada yang dikeluarkan.
  const includedQuestions = (questions || []).filter((q) => !excludedIds.has(q.id));

  const scoringQuestions: ScoringQuestion[] = includedQuestions.map((q) => ({
    id: q.id,
    bobot: q.bobot,
    jenis_soal: q.jenis_soal || "pilihan_ganda",
  }));

  // Ambil semua opsi
  const questionIds = scoringQuestions.map((q) => q.id);
  const { data: options, error: optionsError } = await selectAllRows<{ id: string; question_id: string; is_correct: boolean; teks_pilihan: string }>(
    (f, t) =>
      serviceClient
        .from("options")
        .select("id, question_id, is_correct, teks_pilihan")
        .in("question_id", questionIds.length > 0 ? questionIds : ["__none__"])
        .order("id")
        .range(f, t)
  );

  if (optionsError) {
    console.error("Gagal mengambil opsi hasil ujian:", optionsError);
    return { error: "Gagal mengambil opsi hasil ujian" };
  }

  const scoringOptions: ScoringOption[] = (options || []).map((o) => ({
    id: o.id,
    question_id: o.question_id,
    is_correct: o.is_correct,
    teks_pilihan: o.teks_pilihan,
  }));

  const correctOptionMap = new Map<string, string>();
  for (const opt of scoringOptions) {
    if (opt.is_correct) {
      correctOptionMap.set(opt.question_id, opt.id);
    }
  }

  // Ambil semua sesi
  const { data: sessions, error: sessionsError } = await selectAllRows<{
    id: string; nama: string; kelas: string; status: string;
    waktu_login: string; waktu_selesai_pengerjaan: string | null;
    score: number | null; infraction_count: number | null;
    percobaan_ke?: number | null; ulang_status?: string | null;
  }>(
    (f, t) =>
      serviceClient
        .from("student_sessions")
        // select * → kolom percobaan_ke ikut bila sudah dimigrasi, tanpa error bila belum.
        .select("*")
        .eq("exam_id", examId)
        .order("id")
        .range(f, t)
  );

  if (sessionsError) {
    console.error("Gagal mengambil sesi hasil ujian:", sessionsError);
    return { error: "Gagal mengambil sesi hasil ujian" };
  }

  const sessionIds = (sessions || []).map((s) => s.id);

  // Ambil semua jawaban
  let allAnswers: any /* eslint-disable-line @typescript-eslint/no-explicit-any */[] = [];
  if (sessionIds.length > 0) {
    // Paginasi: jawaban = sesi × soal bisa jauh > 1000 baris. Tanpa ini, jawaban
    // sebagian siswa tak terbaca → rekap salah tampil "Kosong" walau skor terisi.
    const { data: answers, error: answersError } = await selectAllRows<Record<string, unknown>>(
      (f, t) =>
        serviceClient
          .from("student_answers")
          .select("session_id, question_id, option_id, jawaban_teks, jawaban_json, nilai_diperoleh")
          .in("session_id", sessionIds)
          .order("id")
          .range(f, t)
    );

    if (answersError) {
      console.error("Gagal mengambil jawaban hasil ujian:", answersError);
      return { error: "Gagal mengambil jawaban hasil ujian" };
    }

    allAnswers = answers || [];
  }

  const answersBySession = new Map<string, any[] /* eslint-disable-line @typescript-eslint/no-explicit-any */>();
  for (const answer of allAnswers) {
    const list = answersBySession.get(answer.session_id) ?? [];
    list.push(answer);
    answersBySession.set(answer.session_id, list);
  }

  const results: StudentResult[] = (sessions || []).map((s) => {
    const sAnswers = answersBySession.get(s.id) ?? [];
    const answerByQuestion = new Map(sAnswers.map((a) => [a.question_id, a]));
    
    const scoringAnswers: ScoringAnswer[] = sAnswers.map((a) => ({
      question_id: a.question_id,
      option_id: a.option_id,
      jawaban_teks: a.jawaban_teks,
      jawaban_json: a.jawaban_json,
      nilai_diperoleh: a.nilai_diperoleh,
    }));

    const scoreResult = calculateScore(scoringQuestions, scoringOptions, scoringAnswers);
    const detailByQuestion = new Map(scoreResult.details.map((detail) => [detail.question_id, detail]));

    let durasi = null;
    if (s.waktu_selesai_pengerjaan && s.waktu_login) {
      const ms = new Date(s.waktu_selesai_pengerjaan).getTime() - new Date(s.waktu_login).getTime();
      durasi = Math.floor(ms / 60000);
    }

    const kosong = scoringQuestions.length - scoreResult.answeredCount;
    const salah = scoreResult.answeredCount - scoreResult.correctCount;

    const details: StudentResultDetail[] = includedQuestions.map((q, index) => {
      const ans = answerByQuestion.get(q.id);
      const scoringDetail = detailByQuestion.get(q.id);
      return {
        question_id: q.id,
        // Nomor urut TAMPILAN (1..N), bukan order_num mentah. order_num bisa
        // bolong/loncat (soal di-skip saat impor atau dihapus), sehingga memakai
        // order_num membuat rekap seolah jumlah soal lebih banyak dari aslinya.
        question_order: index + 1,
        is_correct: Boolean(scoringDetail?.isCorrect),
        is_answered: Boolean(scoringDetail?.isAnswered),
        is_doubt: Boolean(ans?.is_doubt),
        earned_bobot: scoringDetail?.earnedBobot ?? 0,
        max_bobot: scoringDetail?.maxBobot ?? q.bobot,
        student_option_id: ans?.option_id || null,
        correct_option_id: correctOptionMap.get(q.id) || null,
        pending_grade: Boolean(scoringDetail?.hasPendingManualGrade),
        // Ekspor Excel: teks esai/isian & jawaban terstruktur (menjodohkan, matriks,
        // PG kompleks) supaya guru bisa membaca apa yang dijawab siswa.
        ...(opts.includeAnswerText && q.jenis_soal && TEXT_ANSWER_TYPES.has(q.jenis_soal)
          ? {
              jawaban_teks: (ans?.jawaban_teks as string | null | undefined) ?? null,
              jawaban_json: ans?.jawaban_json ?? null,
            }
          : {}),
      };
    });

    return {
      session_id: s.id,
      nama: s.nama,
      kelas: s.kelas,
      status: normalizeStudentStatus(s.status),
      waktu_login: s.waktu_login,
      waktu_selesai: s.waktu_selesai_pengerjaan,
      durasi_menit: durasi,
      // Saat ada soal dikecualikan, pakai skor LIVE (sudah re-normalisasi atas soal
      // tersisa) agar rekap selalu konsisten walau ada siswa submit setelah exclude.
      // Tanpa exclude: pakai skor DB (fallback ke kalkulasi).
      score: excludedIds.size > 0 ? scoreResult.score : (s.score ?? scoreResult.score),
      benar: scoreResult.correctCount,
      salah,
      kosong,
      has_pending_essay: scoreResult.hasPendingManualGrade,
      infraction_count: s.infraction_count || 0,
      // Percobaan ulang yang belum selesai belum dihitung (nilai tersimpan masih
      // dari percobaan sebelumnya).
      attempts: Math.max(1, (Number(s.percobaan_ke) || 1) - (s.ulang_status ? 1 : 0)),
      details,
    };
  });

  return {
    data: {
      exam: examPayload,
      results,
    },
  };
}
