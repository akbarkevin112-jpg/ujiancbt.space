"use server";

import { revalidatePath } from "next/cache";
import { createServiceClient } from "@/lib/supabase/server";
import { getActiveUser } from "@/lib/auth";
import { getGuardedExam } from "@/lib/exam-access";
import { calculateScore, type ScoringQuestion, type ScoringOption, type ScoringAnswer } from "@/lib/scoring";
import { loadExamAnswerRows } from "@/lib/services/exam-answers";
import { selectAllRows } from "@/lib/supabase/select-all";
import { recordAuditEvent } from "@/lib/security/audit-log";
import {
  FINAL_STATES,
  getExcludedIds,
  recomputeExamScores,
  regradeAutoAnswers,
} from "@/lib/services/exam-rescore";

export interface QuestionRecapOption {
  teks: string | null;
  gambar: string | null;
  is_correct: boolean;
}
export interface QuestionRecapItem {
  id: string;
  order: number; // nomor tampilan 1..N (urut order_num)
  teks_soal: string;
  gambar: string | null;
  jenis_soal: string;
  bobot: number;
  options: QuestionRecapOption[];
  excluded: boolean;
  /** Analisis butir lintas siswa yang sudah selesai. */
  benar: number;
  dijawab: number;
  kosong: number;
  persenBenar: number;
}
export interface QuestionRecapPayload {
  totalSiswa: number; // siswa berstatus final
  includedCount: number;
  excludedCount: number;
  items: QuestionRecapItem[];
  /** false bila kolom excluded_from_scoring belum dimigrasi. */
  supported: boolean;
}

interface QRow { id: string; order_num: number; bobot: number; jenis_soal: string | null; teks_soal: string | null; gambar: string | null }
interface ORow { id: string; question_id: string; is_correct: boolean; teks_pilihan: string | null; gambar: string | null; created_at: string | null }

/** Daftar per-soal untuk panel rekap (preview + analisis butir + status excluded). */
export async function getQuestionRecap(examId: string): Promise<{ data?: QuestionRecapPayload; error?: string }> {
  const exam = await getGuardedExam(examId, "results");
  if (!exam) return { error: "Anda tidak memiliki akses ke ujian ini" };

  const svc = createServiceClient();
  const { ids: excluded, supported } = await getExcludedIds(svc, examId);

  const { data: questions, error: qErr } = await svc
    .from("questions")
    .select("id, order_num, bobot, jenis_soal, teks_soal, gambar")
    .eq("exam_id", examId)
    .order("order_num", { ascending: true });
  if (qErr) return { error: "Gagal memuat soal" };
  const qRows = (questions || []) as QRow[];
  const qIds = qRows.map((q) => q.id);

  const { data: options } = await selectAllRows<ORow>((f, t) =>
    svc
      .from("options")
      .select("id, question_id, is_correct, teks_pilihan, gambar, created_at")
      .in("question_id", qIds.length > 0 ? qIds : ["__none__"])
      .order("created_at", { ascending: true })
      .order("id", { ascending: true })
      .range(f, t)
  );
  const optsByQ = new Map<string, ORow[]>();
  for (const o of options || []) {
    const list = optsByQ.get(o.question_id) ?? [];
    list.push(o);
    optsByQ.set(o.question_id, list);
  }

  // Sesi final + jawaban → analisis butir (benar/dijawab per soal).
  const { data: sessions } = await selectAllRows<{ id: string }>((f, t) =>
    svc.from("student_sessions").select("id").eq("exam_id", examId).in("status", FINAL_STATES).order("id").range(f, t)
  );
  const sessionIds = (sessions || []).map((s) => s.id);
  const totalSiswa = sessionIds.length;
  // Loader bersama (React cache): di halaman Rekap Hasil, data jawaban sudah ditarik
  // getExamResults — panel ini memakai hasil yang sama, tidak menarik ulang.
  const finalIds = new Set(sessionIds);
  const answersBySession = new Map<string, ScoringAnswer[]>();
  for (const a of (await loadExamAnswerRows(examId)).rows) {
    if (!finalIds.has(a.session_id)) continue;
    const list = answersBySession.get(a.session_id) ?? [];
    list.push({
      question_id: a.question_id,
      option_id: a.option_id,
      jawaban_teks: a.jawaban_teks,
      jawaban_json: a.jawaban_json,
      nilai_diperoleh: a.nilai_diperoleh,
    });
    answersBySession.set(a.session_id, list);
  }

  const allScoringQuestions: ScoringQuestion[] = qRows.map((q) => ({ id: q.id, bobot: q.bobot, jenis_soal: q.jenis_soal || "pilihan_ganda" }));
  const allScoringOptions: ScoringOption[] = (options || []).map((o) => ({ id: o.id, question_id: o.question_id, is_correct: o.is_correct, teks_pilihan: o.teks_pilihan }));

  const benarByQ = new Map<string, number>();
  const dijawabByQ = new Map<string, number>();
  for (const sid of sessionIds) {
    const detail = calculateScore(allScoringQuestions, allScoringOptions, answersBySession.get(sid) ?? []).details;
    for (const d of detail) {
      if (d.isAnswered) dijawabByQ.set(d.question_id, (dijawabByQ.get(d.question_id) ?? 0) + 1);
      if (d.isCorrect) benarByQ.set(d.question_id, (benarByQ.get(d.question_id) ?? 0) + 1);
    }
  }

  const items: QuestionRecapItem[] = qRows.map((q, index) => {
    const benar = benarByQ.get(q.id) ?? 0;
    const dijawab = dijawabByQ.get(q.id) ?? 0;
    return {
      id: q.id,
      order: index + 1,
      teks_soal: q.teks_soal ?? "",
      gambar: q.gambar ?? null,
      jenis_soal: q.jenis_soal || "pilihan_ganda",
      bobot: q.bobot,
      options: (optsByQ.get(q.id) ?? []).map((o) => ({ teks: o.teks_pilihan, gambar: o.gambar, is_correct: o.is_correct })),
      excluded: excluded.has(q.id),
      benar,
      dijawab,
      kosong: Math.max(0, totalSiswa - dijawab),
      persenBenar: totalSiswa > 0 ? Math.round((benar / totalSiswa) * 100) : 0,
    };
  });

  return {
    data: {
      totalSiswa,
      includedCount: items.filter((i) => !i.excluded).length,
      excludedCount: items.filter((i) => i.excluded).length,
      items,
      supported,
    },
  };
}

/**
 * Nilai ulang semua jawaban soal otomatis (PG, isian, menjodohkan, dll.) dari
 * kunci yang berlaku sekarang, lalu simpan skor semua sesi final. Dipakai bila
 * kunci dibetulkan SESUDAH siswa mengumpulkan. Esai tidak disentuh.
 */
export async function regradeExamFromKeys(
  examId: string
): Promise<{ success?: boolean; error?: string; changed?: number; sessions?: number }> {
  const exam = await getGuardedExam(examId, "edit");
  if (!exam) return { error: "Anda tidak berhak mengubah penilaian ujian ini." };

  const svc = createServiceClient();
  const { changed, sessions } = await regradeAutoAnswers(svc, examId);

  const session = await getActiveUser();
  await recordAuditEvent({
    eventType: "exam_regraded_from_keys",
    actorUserId: session?.user.id,
    metadata: { examId, changed, sessions },
  });

  revalidatePath(`/admin/exams/${examId}/results`);
  revalidatePath(`/teacher/exams/${examId}/results`);
  return { success: true, changed, sessions };
}

/**
 * Keluarkan / pulihkan soal dari penilaian, lalu hitung ulang & simpan skor
 * semua sesi final. Memerlukan akses MANAGE (pemilik/admin/edit-grant) karena
 * mengubah nilai siswa.
 */
export async function setQuestionsExcluded(
  examId: string,
  questionIds: string[],
  excluded: boolean
): Promise<{ success?: boolean; error?: string }> {
  const exam = await getGuardedExam(examId, "edit");
  if (!exam) return { error: "Anda tidak berhak mengubah penilaian ujian ini." };
  const ids = (questionIds || []).filter(Boolean);
  if (ids.length === 0) return { error: "Tidak ada soal dipilih." };

  const svc = createServiceClient();
  const { error } = await svc
    .from("questions")
    .update({ excluded_from_scoring: excluded, excluded_at: excluded ? new Date().toISOString() : null })
    .eq("exam_id", examId) // isolasi: hanya soal ujian ini
    .in("id", ids);
  if (error) {
    if (error.code === "42703") return { error: "Fitur belum aktif. Jalankan migration_exclude_question.sql di Supabase." };
    return { error: "Gagal memperbarui penilaian soal." };
  }

  await recomputeExamScores(svc, examId);

  const session = await getActiveUser();
  await recordAuditEvent({
    eventType: excluded ? "questions_excluded_from_scoring" : "questions_restored_to_scoring",
    actorUserId: session?.user.id,
    metadata: { examId, count: ids.length },
  });

  revalidatePath(`/admin/exams/${examId}/results`);
  revalidatePath(`/teacher/exams/${examId}/results`);
  return { success: true };
}
