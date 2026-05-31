"use server";

import { createClient } from "@/lib/supabase/server";
import { createServiceClient } from "@/lib/supabase/server";
import { getActiveUser } from "@/lib/auth";

export interface MonitorSession {
  id: string;
  nama: string;
  kelas: string;
  status: string;
  waktu_login: string;
  waktu_selesai_pengerjaan: string | null;
  score: number | null;
  live_score: number; // Raw earned bobot sum
  answered_count: number;
  infraction_count: number;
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
  serverTime: string;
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
    .select("id, mapel, waktu_mulai, waktu_selesai, tipe_ujian, created_by")
    .eq("id", examId)
    .single();

  if (examErr || !exam) {
    return { error: "Ujian tidak ditemukan atau Anda tidak memiliki akses" };
  }

  // Cek kepemilikan untuk guru
  if (session.profile.role === "teacher" && exam.created_by !== session.user.id) {
    return { error: "Anda tidak memiliki akses ke ujian ini" };
  }

  // Gunakan service client untuk ambil data student_sessions (bypass RLS)
  const serviceClient = createServiceClient();

  // Ambil total soal dan total bobot
  const { data: qData, count: totalQuestions } = await serviceClient
    .from("questions")
    .select("bobot", { count: "exact" })
    .eq("exam_id", examId);

  const totalBobot = (qData || []).reduce((sum, q) => sum + (q.bobot || 0), 0);

  // Ambil semua student sessions untuk exam ini
  const { data: sessions, error: sessErr } = await serviceClient
    .from("student_sessions")
    .select("id, nama, kelas, status, waktu_login, waktu_selesai_pengerjaan, score, infraction_count")
    .eq("exam_id", examId)
    .order("waktu_login", { ascending: true });

  if (sessErr) {
    console.error("Error fetching sessions:", sessErr);
    return { error: "Gagal mengambil data sesi siswa" };
  }

  // Hitung jumlah jawaban per session
  const sessionIds = (sessions || []).map((s) => s.id);

  const answerCounts: Record<string, number> = {};
  const liveScores: Record<string, number> = {};

  if (sessionIds.length > 0) {
    // Ambil semua student_answers yang punya option_id (sudah dijawab) atau teks/json
    const { data: answers } = await serviceClient
      .from("student_answers")
      .select("session_id, option_id, jawaban_teks, jawaban_json, nilai_diperoleh")
      .in("session_id", sessionIds);

    // Hitung per session
    for (const ans of answers || []) {
      const isAnswered = ans.option_id || ans.jawaban_teks || (ans.jawaban_json && ans.jawaban_json.length > 0);
      if (isAnswered) {
        answerCounts[ans.session_id] = (answerCounts[ans.session_id] || 0) + 1;
      }
      liveScores[ans.session_id] = (liveScores[ans.session_id] || 0) + (ans.nilai_diperoleh || 0);
    }
  }

  const monitorSessions: MonitorSession[] = (sessions || []).map((s) => ({
    id: s.id,
    nama: s.nama,
    kelas: s.kelas,
    status: s.status,
    waktu_login: s.waktu_login,
    waktu_selesai_pengerjaan: s.waktu_selesai_pengerjaan,
    score: s.score,
    live_score: liveScores[s.id] || 0,
    answered_count: answerCounts[s.id] || 0,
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
      serverTime: new Date().toISOString(),
    },
  };
}
