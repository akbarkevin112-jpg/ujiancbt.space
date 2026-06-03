"use server";

import { revalidatePath } from "next/cache";
import { createClient, createServiceClient } from "@/lib/supabase/server";
import { getActiveUser } from "@/lib/auth";
import { recordAuditEvent } from "@/lib/security/audit-log";
import { calculateScore, type ScoringQuestion, type ScoringOption, type ScoringAnswer } from "@/lib/scoring";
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
  };
  results: StudentResult[];
}

export async function getExamResults(examId: string): Promise<{ data?: ExamResultsPayload; error?: string }> {
  const session = await getActiveUser();
  if (!session) {
    return { error: "Akses ditolak" };
  }

  const supabase = await createClient();
  const { data: exam, error: examErr } = await supabase
    .from("exams")
    .select("id, mapel, tipe_ujian, created_by")
    .eq("id", examId)
    .single();

  if (examErr || !exam) {
    return { error: "Ujian tidak ditemukan" };
  }

  if (session.profile.role === "teacher" && exam.created_by !== session.user.id) {
    return { error: "Anda tidak memiliki akses ke ujian ini" };
  }

  if (exam.tipe_ujian === "external") {
    return {
      data: {
        exam,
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

  const scoringQuestions: ScoringQuestion[] = (questions || []).map((q) => ({
    id: q.id,
    bobot: q.bobot,
    jenis_soal: q.jenis_soal || "pilihan_ganda",
  }));

  // Ambil semua opsi
  const questionIds = scoringQuestions.map((q) => q.id);
  const { data: options, error: optionsError } = await serviceClient
    .from("options")
    .select("id, question_id, is_correct, teks_pilihan")
    .in("question_id", questionIds.length > 0 ? questionIds : ["__none__"]);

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
  const { data: sessions, error: sessionsError } = await serviceClient
    .from("student_sessions")
    .select("id, nama, kelas, status, waktu_login, waktu_selesai_pengerjaan, score, infraction_count")
    .eq("exam_id", examId)
    .order("nama", { ascending: true });

  if (sessionsError) {
    console.error("Gagal mengambil sesi hasil ujian:", sessionsError);
    return { error: "Gagal mengambil sesi hasil ujian" };
  }

  const sessionIds = (sessions || []).map((s) => s.id);

  // Ambil semua jawaban
  let allAnswers: any /* eslint-disable-line @typescript-eslint/no-explicit-any */[] = [];
  if (sessionIds.length > 0) {
    const { data: answers, error: answersError } = await serviceClient
      .from("student_answers")
      .select("session_id, question_id, option_id, jawaban_teks, jawaban_json, nilai_diperoleh")
      .in("session_id", sessionIds);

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

    const details: StudentResultDetail[] = (questions || []).map((q) => {
      const ans = answerByQuestion.get(q.id);
      const scoringDetail = detailByQuestion.get(q.id);
      return {
        question_id: q.id,
        question_order: q.order_num,
        is_correct: Boolean(scoringDetail?.isCorrect),
        is_answered: Boolean(scoringDetail?.isAnswered),
        is_doubt: Boolean(ans?.is_doubt),
        earned_bobot: scoringDetail?.earnedBobot ?? 0,
        max_bobot: scoringDetail?.maxBobot ?? q.bobot,
        student_option_id: ans?.option_id || null,
        correct_option_id: correctOptionMap.get(q.id) || null,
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
      score: s.score ?? scoreResult.score, // Gunakan score DB jika ada, fallback ke kalkulasi
      benar: scoreResult.correctCount,
      salah,
      kosong,
      has_pending_essay: scoreResult.hasPendingManualGrade,
      infraction_count: s.infraction_count || 0,
      details,
    };
  });

  return {
    data: {
      exam,
      results,
    },
  };
}

// ============================================================
// E3 — Rilis nilai ke siswa (terkontrol guru)
// ============================================================

export interface ResultsPublishStatus {
  /** Apakah nilai sudah dirilis ke siswa. */
  published: boolean;
  /** Waktu terakhir dirilis (ISO), bila ada. */
  publishedAt: string | null;
  /** false bila kolom DB belum ada (migrasi E3 belum dijalankan). */
  supported: boolean;
}

const MISSING_COLUMN_CODE = "42703"; // undefined_column

/**
 * Status rilis nilai sebuah ujian. Defensif: bila migrasi E3 belum
 * dijalankan (kolom belum ada), mengembalikan published=false, supported=false
 * sehingga aplikasi tetap aman (skor disembunyikan dari siswa).
 */
export async function getResultsPublishStatus(examId: string): Promise<ResultsPublishStatus> {
  const serviceClient = createServiceClient();
  const { data, error } = await serviceClient
    .from("exams")
    .select("results_published, results_published_at")
    .eq("id", examId)
    .maybeSingle();

  if (error || !data) {
    return { published: false, publishedAt: null, supported: false };
  }

  return {
    published: Boolean(data.results_published),
    publishedAt: (data.results_published_at as string | null) ?? null,
    supported: true,
  };
}

/**
 * Rilis / tarik nilai ujian ke siswa. Hanya guru pemilik atau admin
 * (RLS membatasi ke institusi). Hanya berlaku untuk ujian internal.
 */
export async function setResultsPublished(
  formData: FormData
): Promise<{ ok?: boolean; error?: string }> {
  const session = await getActiveUser();
  if (!session) return { error: "Akses ditolak" };

  const examId = String(formData.get("exam_id") ?? "").trim();
  const publish = String(formData.get("publish") ?? "") === "true";
  if (!examId) return { error: "Ujian tidak valid" };

  const supabase = await createClient();
  const { data: exam, error: examErr } = await supabase
    .from("exams")
    .select("id, tipe_ujian, created_by")
    .eq("id", examId)
    .single();

  if (examErr || !exam) return { error: "Ujian tidak ditemukan" };

  if (session.profile.role === "teacher" && exam.created_by !== session.user.id) {
    return { error: "Anda tidak memiliki akses ke ujian ini" };
  }
  if (exam.tipe_ujian !== "internal") {
    return { error: "Rilis nilai hanya untuk ujian internal" };
  }

  const patch: Record<string, unknown> = {
    results_published: publish,
    results_published_at: publish ? new Date().toISOString() : null,
  };

  const { error: updateErr } = await supabase.from("exams").update(patch).eq("id", examId);

  if (updateErr) {
    if (updateErr.code === MISSING_COLUMN_CODE) {
      return {
        error:
          "Fitur rilis nilai belum aktif di database. Jalankan migrasi migration_e3_results_release.sql di Supabase terlebih dahulu.",
      };
    }
    console.error("Gagal mengubah status rilis nilai:", updateErr);
    return { error: "Gagal menyimpan pengaturan rilis nilai" };
  }

  await recordAuditEvent({
    eventType: publish ? "results_published" : "results_unpublished",
    actorUserId: session.user.id,
    examId,
  });

  revalidatePath(`/teacher/exams/${examId}/results`);
  revalidatePath(`/admin/exams/${examId}/results`);
  return { ok: true };
}
