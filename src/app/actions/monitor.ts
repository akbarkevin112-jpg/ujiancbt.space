"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { createServiceClient } from "@/lib/supabase/server";
import { getActiveUser } from "@/lib/auth";
import { teacherHasResultGrant, decideExamAccess } from "@/lib/exam-access";
import { STUDENT_STATUS_VALUES, type StudentStatus } from "@/types";

export interface MonitorSession {
  id: string;
  nama: string;
  kelas: string;
  status: StudentStatus;
  waktu_login: string;
  waktu_selesai_pengerjaan: string | null;
  score: number | null;
  live_score: number; // Raw earned bobot sum
  answered_count: number;
  infraction_count: number;
}

export interface MonitorSebQuitCode {
  id: string;
  code: string;
  expires_at: string | null;
  is_active: boolean;
  created_at: string;
}

export interface MonitorPayload {
  exam: {
    id: string;
    mapel: string;
    waktu_mulai: string;
    waktu_selesai: string;
    tipe_ujian: string;
  };
  totalQuestions: number;
  totalBobot: number;
  sessions: MonitorSession[];
  sebQuitCode: MonitorSebQuitCode | null;
  serverTime: string;
}

function normalizeStudentStatus(status: string | null | undefined): StudentStatus {
  return STUDENT_STATUS_VALUES.includes(status as StudentStatus)
    ? (status as StudentStatus)
    : "login";
}

function hasAnswerValue(answer: {
  option_id: string | null;
  jawaban_teks: string | null;
  jawaban_json: unknown;
}) {
  if (answer.option_id) return true;
  if (typeof answer.jawaban_teks === "string" && answer.jawaban_teks.trim().length > 0) return true;
  if (Array.isArray(answer.jawaban_json)) return answer.jawaban_json.length > 0;
  if (answer.jawaban_json && typeof answer.jawaban_json === "object") {
    return Object.keys(answer.jawaban_json).length > 0;
  }
  return false;
}

/**
 * Mengambil data monitoring untuk satu exam.
 * Admin: bisa akses semua exam.
 * Guru: hanya exam miliknya.
 */
export async function getMonitorPayload(
  examId: string
): Promise<{ data?: MonitorPayload; error?: string }> {
  const session = await getActiveUser();
  if (!session) {
    return { error: "Akses ditolak" };
  }

  // Ambil exam via anon key (RLS filter otomatis)
  const supabase = await createClient();
  const { data: exam, error: examErr } = await supabase
    .from("exams")
    .select("id, mapel, waktu_mulai, waktu_selesai, tipe_ujian, created_by, institution_id")
    .eq("id", examId)
    .single();

  if (examErr || !exam) {
    return { error: "Ujian tidak ditemukan atau Anda tidak memiliki akses" };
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

  // Gunakan service client untuk ambil data student_sessions (bypass RLS)
  const serviceClient = createServiceClient();

  const [questionResult, sessionResult, sebCodeResult] = await Promise.all([
    serviceClient
      .from("questions")
      .select("id, bobot", { count: "exact" })
      .eq("exam_id", examId),
    serviceClient
      .from("student_sessions")
      .select("id, nama, kelas, status, waktu_login, waktu_selesai_pengerjaan, score, infraction_count")
      .eq("exam_id", examId)
      .order("waktu_login", { ascending: true }),
    serviceClient
      .from("seb_quit_codes")
      .select("id, code, expires_at, is_active, created_at")
      .eq("exam_id", examId)
      .eq("is_active", true)
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle(),
  ]);

  const { data: qData, count: totalQuestions } = questionResult;
  const totalBobot = (qData || []).reduce((sum, q) => sum + (q.bobot || 0), 0);

  const { data: sessions, error: sessErr } = sessionResult;
  if (sessErr) {
    console.error("Error fetching sessions:", sessErr);
    return { error: "Gagal mengambil data sesi siswa" };
  }

  if (sebCodeResult.error) {
    console.error("Error fetching SEB quit code:", sebCodeResult.error);
  }

  const sebQuitCode = sebCodeResult.error
    ? null
    : ((sebCodeResult.data as MonitorSebQuitCode | null) ?? null);

  // Hitung jumlah jawaban per session
  const sessionIds = (sessions || []).map((s) => s.id);

  const answeredQuestionIds: Record<string, Set<string>> = {};
  const liveScores: Record<string, number> = {};

  if (sessionIds.length > 0) {
    // Ambil jawaban absolut per session agar progress tidak over-count saat jawaban diubah.
    const { data: answers } = await serviceClient
      .from("student_answers")
      .select("session_id, question_id, option_id, jawaban_teks, jawaban_json, nilai_diperoleh")
      .in("session_id", sessionIds);

    for (const ans of answers || []) {
      if (hasAnswerValue(ans)) {
        if (!answeredQuestionIds[ans.session_id]) {
          answeredQuestionIds[ans.session_id] = new Set<string>();
        }
        answeredQuestionIds[ans.session_id].add(ans.question_id);
      }
      liveScores[ans.session_id] = (liveScores[ans.session_id] || 0) + (ans.nilai_diperoleh || 0);
    }
  }

  const monitorSessions: MonitorSession[] = (sessions || []).map((s) => ({
    id: s.id,
    nama: s.nama,
    kelas: s.kelas,
    status: normalizeStudentStatus(s.status),
    waktu_login: s.waktu_login,
    waktu_selesai_pengerjaan: s.waktu_selesai_pengerjaan,
    score: s.score,
    live_score: liveScores[s.id] || 0,
    answered_count: answeredQuestionIds[s.id]?.size || 0,
    infraction_count: s.infraction_count || 0,
  }));

  return {
    data: {
      exam: {
        id: exam.id,
        mapel: exam.mapel,
        waktu_mulai: exam.waktu_mulai,
        waktu_selesai: exam.waktu_selesai,
        tipe_ujian: exam.tipe_ujian,
      },
      totalQuestions: totalQuestions ?? 0,
      totalBobot,
      sessions: monitorSessions,
      sebQuitCode,
      serverTime: new Date().toISOString(),
    },
  };
}

/**
 * Hapus log/sesi siswa beserta SELURUH jawabannya (satuan atau beberapa).
 * Hanya untuk ujian milik guru tsb (admin: semua). Hanya sesi milik exam ini
 * yang dihapus (defensif terhadap id sembarang).
 */
export async function deleteStudentSessions(
  examId: string,
  sessionIds: string[]
): Promise<{ success?: boolean; deleted?: number; error?: string }> {
  const session = await getActiveUser();
  if (!session) return { error: "Akses ditolak" };
  if (!Array.isArray(sessionIds) || sessionIds.length === 0) return { error: "Tidak ada data dipilih" };

  // Verifikasi kepemilikan ujian.
  const supabase = await createClient();
  const { data: exam, error: examErr } = await supabase
    .from("exams")
    .select("id, created_by, institution_id")
    .eq("id", examId)
    .single();
  if (examErr || !exam) return { error: "Ujian tidak ditemukan atau tanpa akses" };
  // Hapus log = destruktif (mode "owner"): hanya pembuat / admin se-institusi /
  // super_admin. Guru yang di-grant TIDAK boleh. Gerbang tunggal fail-closed.
  const canDelete = decideExamAccess(
    { role: session.profile.role, userId: session.user.id, institutionId: session.profile.institution_id ?? null },
    { created_by: exam.created_by, institution_id: exam.institution_id },
    false,
    "owner"
  );
  if (!canDelete) {
    return { error: "Anda tidak memiliki akses ke ujian ini" };
  }

  const serviceClient = createServiceClient();
  // Batasi hanya sesi yang benar-benar milik ujian ini.
  const { data: owned } = await serviceClient
    .from("student_sessions")
    .select("id")
    .eq("exam_id", examId)
    .in("id", sessionIds);
  const validIds = (owned || []).map((r) => r.id);
  if (validIds.length === 0) return { error: "Tidak ada sesi yang cocok" };

  // Hapus jawaban dulu, baru sesinya.
  const { error: ansErr } = await serviceClient.from("student_answers").delete().in("session_id", validIds);
  if (ansErr) {
    console.error("Gagal menghapus jawaban siswa:", ansErr);
    return { error: "Gagal menghapus data jawaban" };
  }
  const { error: sessErr } = await serviceClient.from("student_sessions").delete().in("id", validIds);
  if (sessErr) {
    console.error("Gagal menghapus sesi siswa:", sessErr);
    return { error: "Gagal menghapus sesi siswa" };
  }

  revalidatePath(`/${session.profile.role}/exams/${examId}/monitor`);
  revalidatePath(`/${session.profile.role}/exams/${examId}/results`);
  return { success: true, deleted: validIds.length };
}
