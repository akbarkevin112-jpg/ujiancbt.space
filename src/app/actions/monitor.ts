"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { createServiceClient } from "@/lib/supabase/server";
import { getActiveUser } from "@/lib/auth";
import { teacherHasResultGrant, decideExamAccess } from "@/lib/exam-access";
import { hasAnswerPayload } from "@/lib/answers";
import { STUDENT_STATUS_VALUES, type StudentStatus } from "@/types";
import { loadDurasiPerSiswa } from "@/lib/services/exam-timing-service";

export interface MonitorSession {
  id: string;
  nama: string;
  kelas: string;
  status: StudentStatus;
  waktu_login: string;
  /** Hanya terisi pada mode durasi per siswa (patokan sisa waktu siswa ini). */
  waktu_mulai_pengerjaan?: string | null;
  ulang_status?: string | null;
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
    kategori?: string | null;
    /** Pembuat ujian — dipakai kepala halaman untuk menentukan tab Soal/Pengaturan. */
    created_by?: string | null;
    /** Menit per siswa (mode durasi per siswa); null = semua berhenti di waktu_selesai. */
    durasi_per_siswa?: number | null;
  };
  totalQuestions: number;
  totalBobot: number;
  sessions: MonitorSession[];
  sebQuitCode: MonitorSebQuitCode | null;
  /**
   * Token masuk & Kode Pengawas — hanya untuk pembuat ujian dan admin sekolah.
   * Guru yang sekadar diberi akses rekap mendapat null.
   */
  codes?: { token: string | null; proctor_pin: string | null } | null;
  serverTime: string;
}

function normalizeStudentStatus(status: string | null | undefined): StudentStatus {
  return STUDENT_STATUS_VALUES.includes(status as StudentStatus)
    ? (status as StudentStatus)
    : "login";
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
    .select("id, mapel, waktu_mulai, waktu_selesai, tipe_ujian, kategori, created_by, institution_id, token, proctor_pin")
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

  // Mode durasi per siswa → sisa waktu dihitung per siswa dari waktu mulainya.
  // Kolomnya hanya diminta bila mode aktif (berarti migrasi sudah dijalankan).
  const durasiPerSiswa = await loadDurasiPerSiswa(serviceClient, examId);
  const sessionColumns =
    "id, nama, kelas, status, waktu_login, waktu_selesai_pengerjaan, score, infraction_count" +
    (durasiPerSiswa !== null ? ", waktu_mulai_pengerjaan, ulang_status" : "");

  const [questionResult, sessionResult, sebCodeResult] = await Promise.all([
    serviceClient
      .from("questions")
      .select("id, bobot", { count: "exact" })
      .eq("exam_id", examId),
    serviceClient
      .from("student_sessions")
      .select(sessionColumns)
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

  // Jumlah jawaban & skor sementara per sesi. Pakai agregasi DB (RPC) agar
  // tidak kena batas baris API (default 1000) yang membuat "terjawab" &
  // live-score undercount saat total jawaban besar. Skor FINAL tidak
  // terpengaruh (dihitung per-sesi saat submit).
  const sessionIds = ((sessions ?? []) as unknown as { id: string }[]).map((s) => s.id);
  const answeredCountBySession: Record<string, number> = {};
  const liveScores: Record<string, number> = {};

  if (sessionIds.length > 0) {
    const { data: stats, error: statsErr } = await serviceClient.rpc("monitor_answer_stats", {
      p_exam_id: examId,
    });

    if (!statsErr && Array.isArray(stats)) {
      for (const row of stats as { session_id: string; answered_count: number | string; live_score: number | string }[]) {
        answeredCountBySession[row.session_id] = Number(row.answered_count) || 0;
        liveScores[row.session_id] = Number(row.live_score) || 0;
      }
    } else {
      // Fallback (RPC belum dideploy): paginasi agar tidak terpotong batas baris.
      const answeredQuestionIds: Record<string, Set<string>> = {};
      const PAGE = 1000;
      for (let from = 0; ; from += PAGE) {
        const { data: answers } = await serviceClient
          .from("student_answers")
          .select("session_id, question_id, option_id, jawaban_teks, jawaban_json, nilai_diperoleh")
          .in("session_id", sessionIds)
          .range(from, from + PAGE - 1);
        if (!answers || answers.length === 0) break;
        for (const ans of answers) {
          if (hasAnswerPayload(ans)) {
            (answeredQuestionIds[ans.session_id] ??= new Set<string>()).add(ans.question_id);
          }
          liveScores[ans.session_id] = (liveScores[ans.session_id] || 0) + (ans.nilai_diperoleh || 0);
        }
        if (answers.length < PAGE) break;
      }
      for (const sid of Object.keys(answeredQuestionIds)) {
        answeredCountBySession[sid] = answeredQuestionIds[sid].size;
      }
    }
  }

  type SessionRow = {
    id: string;
    nama: string;
    kelas: string;
    status: string;
    waktu_login: string;
    waktu_selesai_pengerjaan: string | null;
    score: number | null;
    infraction_count: number | null;
    waktu_mulai_pengerjaan?: string | null;
    ulang_status?: string | null;
  };
  const monitorSessions: MonitorSession[] = ((sessions ?? []) as unknown as SessionRow[]).map((s) => ({
    id: s.id,
    nama: s.nama,
    kelas: s.kelas,
    status: normalizeStudentStatus(s.status),
    waktu_login: s.waktu_login,
    ...(durasiPerSiswa !== null
      ? { waktu_mulai_pengerjaan: s.waktu_mulai_pengerjaan ?? null, ulang_status: s.ulang_status ?? null }
      : {}),
    waktu_selesai_pengerjaan: s.waktu_selesai_pengerjaan,
    score: s.score,
    live_score: liveScores[s.id] || 0,
    answered_count: answeredCountBySession[s.id] || 0,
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
        kategori: exam.kategori ?? null,
        created_by: exam.created_by ?? null,
        durasi_per_siswa: durasiPerSiswa,
      },
      totalQuestions: totalQuestions ?? 0,
      totalBobot,
      sessions: monitorSessions,
      sebQuitCode,
      codes:
        session.profile.role === "admin" || exam.created_by === session.user.id
          ? { token: exam.token ?? null, proctor_pin: exam.proctor_pin ?? null }
          : null,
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
