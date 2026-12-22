"use server";

import { createClient, createServiceClient } from "@/lib/supabase/server";
import { getActiveUser } from "@/lib/auth";
import { getEntitlementsFor } from "@/lib/entitlements";
import { type EffectivePlan } from "@/lib/plan";
import { summarizePendingGrading, type PendingGradingSummary } from "@/lib/pending-grading";
import { loadPendingGradingCounts } from "@/lib/services/pending-grading";

/** Entitlement efektif institusi user yang sedang login (untuk badge paket). */
export async function getMyEffectivePlan(): Promise<EffectivePlan | null> {
  const session = await getActiveUser();
  if (!session?.profile.institution_id) return null;
  return getEntitlementsFor(session.profile.institution_id);
}

type ExamSummaryRow = {
  id: string;
  mapel: string;
  tipe_ujian: string;
  waktu_mulai: string;
  waktu_selesai: string;
  created_at: string;
};

type SessionSummaryRow = {
  id: string;
  exam_id: string;
  nama: string;
  kelas: string;
  status: string;
  waktu_login: string;
  waktu_selesai_pengerjaan: string | null;
  score: number | null;
};

export interface DashboardExamItem {
  id: string;
  mapel: string;
  tipe_ujian: string;
  waktu_mulai: string;
  waktu_selesai: string;
  status: "Belum mulai" | "Aktif" | "Selesai";
  participants: number;
  submitted: number;
}

export interface DashboardResultItem {
  sessionId: string;
  examId: string;
  nama: string;
  kelas: string;
  mapel: string;
  status: string;
  score: number | null;
  finishedAt: string | null;
}

export interface DashboardSummary {
  stats: {
    activeExams: number;
    upcomingExams: number;
    finishedExams: number;
    studentsToday: number;
    totalExams: number;
    bankExams: number;
    /** Siswa (ujian internal) selesai tapi belum bernilai → butuh koreksi manual essay. */
    pendingGrading: number;
    /** Rincian koreksi essay: jumlah ujian & ujian tunggalnya (untuk tautan langsung). */
    pendingGradingSummary: PendingGradingSummary;
    /** Guru menunggu approval (khusus admin). */
    pendingTeachers: number;
    /** Peserta yang sedang online/mengerjakan saat ini. */
    activeNow: number;
  };
  activeOrUpcoming: DashboardExamItem[];
  latestResults: DashboardResultItem[];
  /** Guru menunggu approval, paling lama dulu (maks 5) — untuk disetujui langsung dari dashboard. */
  pendingTeacherList: PendingTeacherItem[];
}

export interface PendingTeacherItem {
  id: string;
  full_name: string | null;
  created_at: string | null;
}

function getExamStatus(exam: Pick<ExamSummaryRow, "waktu_mulai" | "waktu_selesai">, now: Date): DashboardExamItem["status"] {
  const start = new Date(exam.waktu_mulai);
  const end = new Date(exam.waktu_selesai);

  if (now < start) return "Belum mulai";
  if (now > end) return "Selesai";
  return "Aktif";
}

export async function getDashboardSummary(): Promise<DashboardSummary> {
  const session = await getActiveUser();
  const supabase = await createClient();
  const serviceClient = createServiceClient();
  const now = new Date();
  const todayStart = new Date(now);
  todayStart.setHours(0, 0, 0, 0);

  // ISOLASI TENANT: scope eksplisit ke institusi user (jangan andalkan RLS saja).
  // admin -> semua ujian institusinya; guru -> ujian miliknya.
  const institutionId = session?.profile.institution_id ?? null;
  let examQuery = supabase
    .from("exams")
    .select("id, mapel, tipe_ujian, waktu_mulai, waktu_selesai, created_at, institution_id, created_by")
    .order("waktu_mulai", { ascending: true });
  if (institutionId) {
    examQuery = examQuery.eq("institution_id", institutionId);
  } else {
    // Tanpa institusi (mis. super admin) — dashboard ini tidak menampilkan apa pun.
    examQuery = examQuery.eq("institution_id", "00000000-0000-0000-0000-000000000000");
  }
  if (session?.profile.role === "teacher") {
    examQuery = examQuery.eq("created_by", session.user.id);
  }
  const { data: examsData, error: examsError } = await examQuery;

  if (examsError) {
    console.error("Gagal mengambil ringkasan dashboard:", examsError);
  }

  const exams = ((examsData || []) as ExamSummaryRow[]);
  const regularExams = exams.filter((exam) => exam.tipe_ujian !== "bank");
  const bankExams = exams.filter((exam) => exam.tipe_ujian === "bank");
  const examIds = regularExams.map((exam) => exam.id);

  // Hemat egress: dulu SEMUA sesi siswa dari semua ujian ditarik (ratusan KB per
  // buka dashboard, terpotong di 1.000 baris). Sekarang hanya hitungan (head count),
  // sesi 5 ujian aktif/mendatang, dan 5 hasil terbaru.
  const FINISHED_STATES = ["submitted", "time_expired", "exit_verified"];
  const withStatus = regularExams.map((exam) => ({ exam, status: getExamStatus(exam, now) }));
  const upcoming = withStatus
    .filter((e) => e.status !== "Selesai")
    .sort((a, b) => new Date(a.exam.waktu_mulai).getTime() - new Date(b.exam.waktu_mulai).getTime())
    .slice(0, 5);

  // Peserta & yang selesai — hanya untuk ujian yang tampil (maks 5).
  const countsByExam = new Map<string, { participants: number; submitted: number }>();
  if (upcoming.length > 0) {
    const { data: upSessions, error: upErr } = await serviceClient
      .from("student_sessions")
      .select("exam_id, status")
      .in("exam_id", upcoming.map((e) => e.exam.id));
    if (upErr) console.error("Gagal mengambil sesi ujian aktif:", upErr);
    for (const s of (upSessions || []) as { exam_id: string; status: string }[]) {
      const c = countsByExam.get(s.exam_id) ?? { participants: 0, submitted: 0 };
      c.participants += 1;
      if (FINISHED_STATES.includes(s.status)) c.submitted += 1;
      countsByExam.set(s.exam_id, c);
    }
  }

  const countSessions = async (
    ids: string[],
    apply: (q: ReturnType<typeof sessionCountQuery>) => ReturnType<typeof sessionCountQuery>
  ): Promise<number> => {
    if (ids.length === 0) return 0;
    const { count, error } = await apply(sessionCountQuery(ids));
    if (error) {
      console.error("Gagal menghitung sesi dashboard:", error);
      return 0;
    }
    return count ?? 0;
  };
  const sessionCountQuery = (ids: string[]) =>
    serviceClient.from("student_sessions").select("id", { count: "exact", head: true }).in("exam_id", ids);

  const internalExams = regularExams.filter((exam) => exam.tipe_ujian === "internal");
  const [studentsToday, pendingCounts, activeNow, latestRes] = await Promise.all([
    countSessions(examIds, (q) => q.gte("waktu_login", todayStart.toISOString())),
    // Koreksi essay: per ujian, siswa yang selesai tapi skornya masih null.
    loadPendingGradingCounts(serviceClient, internalExams.map((exam) => exam.id)),
    // Peserta aktif sekarang: status login/in_progress (untuk kuota live).
    countSessions(examIds, (q) => q.in("status", ["login", "in_progress"])),
    examIds.length > 0
      ? serviceClient
          .from("student_sessions")
          .select("id, exam_id, nama, kelas, status, waktu_login, waktu_selesai_pengerjaan, score")
          .in("exam_id", examIds)
          .in("status", FINISHED_STATES)
          .order("waktu_selesai_pengerjaan", { ascending: false, nullsFirst: false })
          .limit(5)
      : Promise.resolve({ data: [] as SessionSummaryRow[], error: null }),
  ]);

  const examItems = withStatus.map(({ exam, status }) => ({
    id: exam.id,
    mapel: exam.mapel,
    tipe_ujian: exam.tipe_ujian,
    waktu_mulai: exam.waktu_mulai,
    waktu_selesai: exam.waktu_selesai,
    status,
    participants: countsByExam.get(exam.id)?.participants ?? 0,
    submitted: countsByExam.get(exam.id)?.submitted ?? 0,
  }));

  const pendingGradingSummary = summarizePendingGrading(pendingCounts, internalExams);

  const examMap = new Map(regularExams.map((exam) => [exam.id, exam]));
  const latestResults = ((latestRes.data || []) as SessionSummaryRow[]).map((session) => {
    const exam = examMap.get(session.exam_id);
    return {
      sessionId: session.id,
      examId: session.exam_id,
      nama: session.nama,
      kelas: session.kelas,
      mapel: exam?.mapel || "Ujian",
      status: session.status,
      score: session.score,
      finishedAt: session.waktu_selesai_pengerjaan,
    };
  });

  // Guru menunggu approval — khusus admin (RLS membatasi ke institusi admin).
  let pendingTeachers = 0;
  let pendingTeacherList: PendingTeacherItem[] = [];
  if (session?.profile.role === "admin" && institutionId) {
    const { data: pendingRows, count, error: pendingError } = await supabase
      .from("profiles")
      .select("id, full_name, created_at", { count: "exact" })
      .eq("role", "teacher")
      .eq("status", "pending")
      .eq("institution_id", institutionId)
      .order("created_at", { ascending: true })
      .limit(5);
    if (pendingError) {
      console.error("Gagal menghitung guru pending:", pendingError);
    } else {
      pendingTeachers = count ?? 0;
      pendingTeacherList = (pendingRows ?? []) as PendingTeacherItem[];
    }
  }

  return {
    stats: {
      activeExams: examItems.filter((exam) => exam.status === "Aktif").length,
      upcomingExams: examItems.filter((exam) => exam.status === "Belum mulai").length,
      finishedExams: examItems.filter((exam) => exam.status === "Selesai").length,
      studentsToday,
      totalExams: regularExams.length,
      bankExams: bankExams.length,
      pendingGrading: pendingGradingSummary.students,
      pendingGradingSummary,
      pendingTeachers,
      activeNow,
    },
    activeOrUpcoming: examItems
      .filter((exam) => exam.status !== "Selesai")
      .sort((a, b) => new Date(a.waktu_mulai).getTime() - new Date(b.waktu_mulai).getTime())
      .slice(0, 5),
    latestResults,
    pendingTeacherList,
  };
}
