// Hitung ulang nilai ujian di sisi server (service role).
//
// Modul biasa (BUKAN "use server") agar fungsinya tidak terekspos sebagai server
// action tanpa pemeriksaan akses — pemanggil (aksi/route) wajib memverifikasi
// hak akses lebih dulu.

import type { createServiceClient } from "@/lib/supabase/server";
import {
  calculateScore,
  evaluateQuestionScore,
  type ScoringAnswer,
  type ScoringOption,
  type ScoringQuestion,
} from "@/lib/scoring";
import { selectAllRows } from "@/lib/supabase/select-all";

export const FINAL_STATES = ["submitted", "time_expired", "exit_verified"];

type Svc = ReturnType<typeof createServiceClient>;

/** Set id soal yang dikecualikan (defensif: kolom mungkin belum dimigrasi). */
export async function getExcludedIds(svc: Svc, examId: string): Promise<{ ids: Set<string>; supported: boolean }> {
  const { data, error } = await svc
    .from("questions")
    .select("id")
    .eq("exam_id", examId)
    .eq("excluded_from_scoring", true);
  if (error) return { ids: new Set(), supported: false }; // 42703 dll → fitur belum aktif
  return { ids: new Set((data || []).map((r) => r.id as string)), supported: true };
}

export async function fetchAnswersBySession(svc: Svc, sessionIds: string[]) {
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

async function finalSessionIds(svc: Svc, examId: string): Promise<string[]> {
  const { data: sessions } = await selectAllRows<{ id: string }>((f, t) =>
    svc.from("student_sessions").select("id").eq("exam_id", examId).in("status", FINAL_STATES).order("id").range(f, t)
  );
  return (sessions || []).map((s) => s.id);
}

/**
 * Hitung ulang & SIMPAN skor semua sesi final sebuah ujian, mengecualikan soal
 * yang ditandai excluded_from_scoring. Skor = (earned / total) * 100 atas soal
 * tersisa (re-normalisasi otomatis lewat calculateScore). Sesi belum final
 * (login/in_progress) tidak disentuh.
 */
export async function recomputeExamScores(svc: Svc, examId: string): Promise<void> {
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

  const sessionIds = await finalSessionIds(svc, examId);
  const answersBySession = await fetchAnswersBySession(svc, sessionIds);

  await Promise.all(
    sessionIds.map(async (sid) => {
      const score = calculateScore(scoringQuestions, scoringOptions, answersBySession.get(sid) ?? []).score;
      await svc.from("student_sessions").update({ score }).eq("id", sid);
    })
  );
}

/**
 * Nilai ulang jawaban soal OTOMATIS (bukan esai) dari kunci yang berlaku SEKARANG.
 *
 * `nilai_diperoleh` soal otomatis disimpan saat siswa mengumpulkan dan dipakai
 * apa adanya saat rekap — jadi bila guru membetulkan kunci sesudah ujian, nilai
 * lama tidak berubah. Fungsi ini menghitung ulang nilai per jawaban, lalu skor
 * sesi. Esai tidak disentuh (nilainya diisi manual oleh guru).
 *
 * @param questionIds batasi ke soal tertentu; kosong/undefined = semua soal ujian.
 * @returns jumlah jawaban yang nilainya berubah & jumlah sesi final.
 */
export async function regradeAutoAnswers(
  svc: Svc,
  examId: string,
  questionIds?: string[]
): Promise<{ changed: number; sessions: number }> {
  let qQuery = svc.from("questions").select("id, bobot, jenis_soal").eq("exam_id", examId);
  if (questionIds && questionIds.length > 0) qQuery = qQuery.in("id", questionIds);
  const { data: questions } = await qQuery;
  const autoQuestions: ScoringQuestion[] = (questions || [])
    .filter((q) => (q.jenis_soal || "pilihan_ganda") !== "essay")
    .map((q) => ({ id: q.id, bobot: q.bobot, jenis_soal: q.jenis_soal || "pilihan_ganda" }));

  const sessionIds = await finalSessionIds(svc, examId);
  if (autoQuestions.length === 0 || sessionIds.length === 0) {
    return { changed: 0, sessions: sessionIds.length };
  }
  const autoIds = autoQuestions.map((q) => q.id);
  const byId = new Map(autoQuestions.map((q) => [q.id, q]));

  const { data: options } = await selectAllRows<{ id: string; question_id: string; is_correct: boolean; teks_pilihan: string | null }>(
    (f, t) =>
      svc
        .from("options")
        .select("id, question_id, is_correct, teks_pilihan")
        .in("question_id", autoIds)
        .order("id")
        .range(f, t)
  );
  const optsByQ = new Map<string, ScoringOption[]>();
  for (const o of options || []) {
    const list = optsByQ.get(o.question_id) ?? [];
    list.push({ id: o.id, question_id: o.question_id, is_correct: o.is_correct, teks_pilihan: o.teks_pilihan });
    optsByQ.set(o.question_id, list);
  }

  const { data: answers } = await selectAllRows<Record<string, unknown>>((f, t) =>
    svc
      .from("student_answers")
      .select("id, session_id, question_id, option_id, jawaban_teks, jawaban_json, nilai_diperoleh")
      .in("session_id", sessionIds)
      .in("question_id", autoIds)
      .order("id")
      .range(f, t)
  );

  const updates: { id: string; nilai: number }[] = [];
  for (const a of answers || []) {
    const q = byId.get(a.question_id as string);
    if (!q) continue;
    const fresh: ScoringAnswer = {
      question_id: q.id,
      option_id: (a.option_id as string) ?? null,
      jawaban_teks: (a.jawaban_teks as string) ?? null,
      jawaban_json: a.jawaban_json,
      nilai_diperoleh: null, // abaikan nilai lama → hitung dari kunci sekarang
    };
    const earned = evaluateQuestionScore(q, optsByQ.get(q.id) ?? [], fresh).earnedBobot;
    const old = a.nilai_diperoleh === null || a.nilai_diperoleh === undefined ? null : Number(a.nilai_diperoleh);
    if (old === null || Math.abs(old - earned) > 1e-9) updates.push({ id: a.id as string, nilai: earned });
  }

  for (let i = 0; i < updates.length; i += 25) {
    await Promise.all(
      updates.slice(i, i + 25).map((u) => svc.from("student_answers").update({ nilai_diperoleh: u.nilai }).eq("id", u.id))
    );
  }

  await recomputeExamScores(svc, examId);
  return { changed: updates.length, sessions: sessionIds.length };
}
