// Inti pengulangan ujian di sisi server — dipakai bersama oleh server action
// siswa (mulai ulang, submit, auto-expire) dan halaman selesai/login.
// Modul biasa (BUKAN "use server") agar bisa diimpor dari mana saja di server.
// Aturan murni (kelayakan, pilih nilai terbaik) ada di lib/retake.ts.

import { createServiceClient } from "@/lib/supabase/server";
import { calculateScore } from "@/lib/scoring";
import { hasAnswerPayload } from "@/lib/answers";
import { recordAuditEvent } from "@/lib/security/audit-log";
import {
  getRetakeEligibility,
  pickBestScore,
  type RetakeEligibility,
  type RetakeExamSettings,
  type RetakeSessionState,
} from "@/lib/retake";

type Svc = ReturnType<typeof createServiceClient>;

/**
 * Pengaturan pengulangan sebuah ujian + apakah memuat soal essay. Null bila
 * kolom belum dimigrasi (migration_ulang_ujian.sql) → fitur dianggap mati.
 */
export async function loadRetakeExamSettings(svc: Svc, examId: string): Promise<RetakeExamSettings | null> {
  const { data, error } = await svc
    .from("exams")
    .select("ulang_aktif, ulang_batas_nilai, ulang_maks, tipe_ujian, waktu_selesai")
    .eq("id", examId)
    .maybeSingle();
  if (error || !data) return null;

  const { count } = await svc
    .from("questions")
    .select("id", { count: "exact", head: true })
    .eq("exam_id", examId)
    .eq("jenis_soal", "essay");

  return { ...data, has_essay: (count ?? 0) > 0 };
}

/** Kelayakan mengulang sebuah sesi saat ini — null bila fitur belum dimigrasi. */
export async function getSessionRetakeStatus(
  svc: Svc,
  session: RetakeSessionState & { exam_id: string }
): Promise<{ settings: RetakeExamSettings; eligibility: RetakeEligibility } | null> {
  const settings = await loadRetakeExamSettings(svc, session.exam_id);
  if (!settings) return null;
  return { settings, eligibility: getRetakeEligibility(settings, session, Date.now()) };
}

interface RetakeSessionRow {
  id: string;
  exam_id: string;
  score: number | string | null;
  percobaan_ke?: number | null;
}

/**
 * Selesaikan percobaan ulang yang sedang berjalan:
 * 1. Hitung nilai dari jawaban percobaan ini (student_retake_answers).
 * 2. Bila LEBIH TINGGI dari nilai tersimpan, jawaban percobaan ini menggantikan
 *    student_answers dan score — selain itu nilai & jawaban lama dipertahankan.
 * 3. Bersihkan jawaban percobaan & ulang_status. Status sesi tidak disentuh
 *    (tetap final sepanjang pengulangan).
 *
 * `requireComplete` = submit manual ujian internal: wajib menjawab semua soal
 * (sama dengan aturan percobaan pertama). Waktu habis → tidak diwajibkan.
 */
export async function finalizeRetake(
  svc: Svc,
  session: RetakeSessionRow,
  opts: { requireComplete: boolean; reason: "submitted" | "time_expired" }
): Promise<{ error?: string; score?: number | null; improved?: boolean }> {
  const { data: questions } = await svc
    .from("questions")
    .select("id, bobot, jenis_soal")
    .eq("exam_id", session.exam_id);
  const questionIds = (questions || []).map((q) => q.id as string);

  const { data: allOptions } = await svc
    .from("options")
    .select("id, question_id, is_correct, teks_pilihan")
    .in("question_id", questionIds.length > 0 ? questionIds : ["__none__"]);

  const { data: retakeAnswers, error: raErr } = await svc
    .from("student_retake_answers")
    .select("question_id, option_id, jawaban_teks, jawaban_json, nilai_diperoleh, waktu_dijawab")
    .eq("session_id", session.id);
  if (raErr) {
    console.error("Gagal membaca jawaban percobaan ulang:", raErr);
    return { error: "Gagal memproses percobaan ulang" };
  }
  const answers = (retakeAnswers || []).filter((a) => questionIds.includes(a.question_id as string));

  if (opts.requireComplete) {
    const answered = new Set(answers.filter((a) => hasAnswerPayload(a)).map((a) => a.question_id as string));
    if (answered.size < questionIds.length) {
      return {
        error: `Jawaban belum lengkap. Anda baru menjawab ${answered.size} dari ${questionIds.length} soal.`,
      };
    }
  }

  // Soal yang dikeluarkan dari penilaian tidak ikut dihitung (sama dgn submit biasa).
  const excluded = new Set<string>();
  {
    const { data: exRows, error: exErr } = await svc
      .from("questions")
      .select("id")
      .eq("exam_id", session.exam_id)
      .eq("excluded_from_scoring", true);
    if (!exErr) for (const r of exRows || []) excluded.add(r.id as string);
  }

  const attemptScore = calculateScore(
    (questions || [])
      .filter((q) => !excluded.has(q.id as string))
      .map((q) => ({ id: q.id as string, bobot: q.bobot as number, jenis_soal: (q.jenis_soal as string) || "pilihan_ganda" })),
    (allOptions || []).map((o) => ({
      id: o.id as string,
      question_id: o.question_id as string,
      is_correct: o.is_correct as boolean,
      teks_pilihan: o.teks_pilihan as string | null,
    })),
    answers.map((a) => ({
      question_id: a.question_id as string,
      option_id: a.option_id as string | null,
      jawaban_teks: a.jawaban_teks as string | null,
      jawaban_json: a.jawaban_json,
      nilai_diperoleh: a.nilai_diperoleh as number | null,
    }))
  ).score;

  const { useAttempt, score } = pickBestScore(session.score, attemptScore);

  if (useAttempt) {
    // Tulis jawaban percobaan ini ke student_answers lebih dulu (upsert per
    // soal) — bila gagal, jawaban lama masih utuh dan tidak ada yang terhapus.
    const rows = answers.map((a) => ({
      session_id: session.id,
      question_id: a.question_id,
      option_id: a.option_id,
      jawaban_teks: a.jawaban_teks,
      jawaban_json: a.jawaban_json,
      nilai_diperoleh: a.nilai_diperoleh,
      waktu_dijawab: a.waktu_dijawab,
    }));
    if (rows.length > 0) {
      const { error: upErr } = await svc
        .from("student_answers")
        .upsert(rows, { onConflict: "session_id,question_id" });
      if (upErr) {
        console.error("Gagal menyalin jawaban percobaan ulang:", upErr);
        return { error: "Gagal menyimpan hasil percobaan ulang. Coba kumpulkan lagi." };
      }
    }
    // Lalu buang jawaban lama untuk soal yang tidak dijawab di percobaan ini.
    let del = svc.from("student_answers").delete().eq("session_id", session.id);
    const answeredIds = rows.map((r) => r.question_id as string);
    if (answeredIds.length > 0) del = del.not("question_id", "in", `(${answeredIds.join(",")})`);
    const { error: delErr } = await del;
    if (delErr) console.error("Gagal membersihkan jawaban lama percobaan ulang:", delErr);
  }

  const sessionUpdate: Record<string, unknown> = { ulang_status: null };
  if (useAttempt) {
    sessionUpdate.score = score;
    sessionUpdate.waktu_selesai_pengerjaan = new Date().toISOString();
  }
  const { error: sErr } = await svc.from("student_sessions").update(sessionUpdate).eq("id", session.id);
  if (sErr) {
    console.error("Gagal menyelesaikan percobaan ulang:", sErr);
    return { error: "Gagal mengumpulkan percobaan ulang" };
  }

  const { error: clrErr } = await svc.from("student_retake_answers").delete().eq("session_id", session.id);
  if (clrErr) console.error("Gagal membersihkan jawaban percobaan ulang:", clrErr);

  await recordAuditEvent({
    eventType: "exam_retake_submit",
    examId: session.exam_id,
    sessionId: session.id,
    metadata: {
      reason: opts.reason,
      attempt: session.percobaan_ke ?? null,
      attemptScore,
      previousBest: session.score,
      savedScore: score,
      improved: useAttempt,
    },
  });

  return { score, improved: useAttempt };
}
