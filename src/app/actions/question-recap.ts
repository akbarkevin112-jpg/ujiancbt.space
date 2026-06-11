"use server";

import { revalidatePath } from "next/cache";
import { createServiceClient } from "@/lib/supabase/server";
import { getActiveUser } from "@/lib/auth";
import { getGuardedExam } from "@/lib/exam-access";
import { calculateScore, type ScoringQuestion, type ScoringOption, type ScoringAnswer } from "@/lib/scoring";
import { selectAllRows } from "@/lib/supabase/select-all";
import { recordAuditEvent } from "@/lib/security/audit-log";

const FINAL_STATES = ["submitted", "time_expired", "exit_verified"];

type Svc = ReturnType<typeof createServiceClient>;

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

/** Set id soal yang dikecualikan (defensif: kolom mungkin belum dimigrasi). */
async function getExcludedIds(svc: Svc, examId: string): Promise<{ ids: Set<string>; supported: boolean }> {
  const { data, error } = await svc
    .from("questions")
    .select("id")
    .eq("exam_id", examId)
    .eq("excluded_from_scoring", true);
  if (error) return { ids: new Set(), supported: false }; // 42703 dll → fitur belum aktif
  return { ids: new Set((data || []).map((r) => r.id as string)), supported: true };
}

interface QRow { id: string; order_num: number; bobot: number; jenis_soal: string | null; teks_soal: string | null; gambar: string | null }
interface ORow { id: string; question_id: string; is_correct: boolean; teks_pilihan: string | null; gambar: string | null; urutan: string | null }

async function fetchAnswersBySession(svc: Svc, sessionIds: string[]) {
  const map = new Map<string, ScoringAnswer[]>();
  if (sessionIds.length === 0) return map;
  const { data } = await selectAllRows<Record<string, unknown>>((f, t) =>
    svc
      .from("student_answers")
      .select("session_id, question_id, option_id, jawaban_teks, jawaban_json, nilai_diperoleh")
      .in("session_id", sessionIds)
      .order("id")
      .range(f, t)
  );
  for (const a of data || []) {
    const sid = a.session_id as string;
    const list = map.get(sid) ?? [];
    list.push({
      question_id: a.question_id as string,
      option_id: (a.option_id as string) ?? null,
      jawaban_teks: (a.jawaban_teks as string) ?? null,
      jawaban_json: a.jawaban_json,
      nilai_diperoleh: (a.nilai_diperoleh as number) ?? null,
    });
    map.set(sid, list);
  }
  return map;
}

/**
 * Hitung ulang & SIMPAN skor semua sesi final sebuah ujian, mengecualikan soal
 * yang ditandai excluded_from_scoring. Skor = (earned / total) * 100 atas soal
 * tersisa (re-normalisasi otomatis lewat calculateScore). Sesi belum final
 * (login/in_progress) tidak disentuh.
 */
async function recomputeExamScores(svc: Svc, examId: string): Promise<void> {
  const { ids: excluded } = await getExcludedIds(svc, examId);

  const { data: questions } = await svc
    .from("questions")
    .select("id, bobot, jenis_soal")
    .eq("exam_id", examId);
  const included = (questions || []).filter((q) => !excluded.has(q.id));
  const scoringQuestions: ScoringQuestion[] = included.map((q) => ({
    id: q.id,
    bobot: q.bobot,
    jenis_soal: q.jenis_soal || "pilihan_ganda",
  }));
  const includedIds = scoringQuestions.map((q) => q.id);

  const { data: options } = await selectAllRows<{ id: string; question_id: string; is_correct: boolean; teks_pilihan: string | null }>(
    (f, t) =>
      svc
        .from("options")
        .select("id, question_id, is_correct, teks_pilihan")
        .in("question_id", includedIds.length > 0 ? includedIds : ["__none__"])
        .order("id")
        .range(f, t)
  );
  const scoringOptions: ScoringOption[] = (options || []).map((o) => ({
    id: o.id,
    question_id: o.question_id,
    is_correct: o.is_correct,
    teks_pilihan: o.teks_pilihan,
  }));

  const { data: sessions } = await selectAllRows<{ id: string }>((f, t) =>
    svc.from("student_sessions").select("id").eq("exam_id", examId).in("status", FINAL_STATES).order("id").range(f, t)
  );
  const sessionIds = (sessions || []).map((s) => s.id);
  const answersBySession = await fetchAnswersBySession(svc, sessionIds);

  await Promise.all(
    sessionIds.map(async (sid) => {
      const score = calculateScore(scoringQuestions, scoringOptions, answersBySession.get(sid) ?? []).score;
      await svc.from("student_sessions").update({ score }).eq("id", sid);
    })
  );
}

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
      .select("id, question_id, is_correct, teks_pilihan, gambar, urutan")
      .in("question_id", qIds.length > 0 ? qIds : ["__none__"])
      .order("urutan", { ascending: true })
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
  const answersBySession = await fetchAnswersBySession(svc, sessionIds);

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
