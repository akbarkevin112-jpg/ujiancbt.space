"use server";

import { createClient, createServiceClient } from "@/lib/supabase/server";
import { getActiveUser } from "@/lib/auth";
import { getEffectivePlan, type EffectivePlan } from "@/lib/plan";

/** Entitlement efektif institusi user yang sedang login (untuk badge paket). */
export async function getMyEffectivePlan(): Promise<EffectivePlan | null> {
  const session = await getActiveUser();
  if (!session?.profile.institution_id) return null;
  const supabase = await createClient();
  const { data: inst } = await supabase
    .from("institutions")
    .select("plan, status, trial_ends_at, founding, max_concurrent_students")
    .eq("id", session.profile.institution_id)
    .single();
  if (!inst) return null;
  return getEffectivePlan(inst);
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
  };
  activeOrUpcoming: DashboardExamItem[];
  latestResults: DashboardResultItem[];
}

function getExamStatus(exam: Pick<ExamSummaryRow, "waktu_mulai" | "waktu_selesai">, now: Date): DashboardExamItem["status"] {
  const start = new Date(exam.waktu_mulai);
  const end = new Date(exam.waktu_selesai);

  if (now < start) return "Belum mulai";
  if (now > end) return "Selesai";
  return "Aktif";
}

export async function getDashboardSummary(): Promise<DashboardSummary> {
  const supabase = await createClient();
  const serviceClient = createServiceClient();
  const now = new Date();
  const todayStart = new Date(now);
  todayStart.setHours(0, 0, 0, 0);

  const { data: examsData, error: examsError } = await supabase
    .from("exams")
    .select("id, mapel, tipe_ujian, waktu_mulai, waktu_selesai, created_at")
    .order("waktu_mulai", { ascending: true });

  if (examsError) {
    console.error("Gagal mengambil ringkasan dashboard:", examsError);
  }

  const exams = ((examsData || []) as ExamSummaryRow[]);
  const regularExams = exams.filter((exam) => exam.tipe_ujian !== "bank");
  const bankExams = exams.filter((exam) => exam.tipe_ujian === "bank");
  const examIds = regularExams.map((exam) => exam.id);

  let sessions: SessionSummaryRow[] = [];
  if (examIds.length > 0) {
    const { data: sessionsData, error: sessionsError } = await serviceClient
      .from("student_sessions")
      .select("id, exam_id, nama, kelas, status, waktu_login, waktu_selesai_pengerjaan, score")
      .in("exam_id", examIds);

    if (sessionsError) {
      console.error("Gagal mengambil sesi dashboard:", sessionsError);
    } else {
      sessions = (sessionsData || []) as SessionSummaryRow[];
    }
  }

  const sessionsByExam = new Map<string, SessionSummaryRow[]>();
  for (const session of sessions) {
    const list = sessionsByExam.get(session.exam_id) || [];
    list.push(session);
    sessionsByExam.set(session.exam_id, list);
  }

  const examItems = regularExams.map((exam) => {
    const examSessions = sessionsByExam.get(exam.id) || [];
    return {
      id: exam.id,
      mapel: exam.mapel,
      tipe_ujian: exam.tipe_ujian,
      waktu_mulai: exam.waktu_mulai,
      waktu_selesai: exam.waktu_selesai,
      status: getExamStatus(exam, now),
      participants: examSessions.length,
      submitted: examSessions.filter((session) =>
        ["submitted", "time_expired", "exit_verified"].includes(session.status)
      ).length,
    };
  });

  const examMap = new Map(regularExams.map((exam) => [exam.id, exam]));
  const latestResults = sessions
    .filter((session) => ["submitted", "time_expired", "exit_verified"].includes(session.status))
    .sort((a, b) =>
      new Date(b.waktu_selesai_pengerjaan || b.waktu_login).getTime() -
      new Date(a.waktu_selesai_pengerjaan || a.waktu_login).getTime()
    )
    .slice(0, 5)
    .map((session) => {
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

  return {
    stats: {
      activeExams: examItems.filter((exam) => exam.status === "Aktif").length,
      upcomingExams: examItems.filter((exam) => exam.status === "Belum mulai").length,
      finishedExams: examItems.filter((exam) => exam.status === "Selesai").length,
      studentsToday: sessions.filter((session) => new Date(session.waktu_login) >= todayStart).length,
      totalExams: regularExams.length,
      bankExams: bankExams.length,
    },
    activeOrUpcoming: examItems
      .filter((exam) => exam.status !== "Selesai")
      .sort((a, b) => new Date(a.waktu_mulai).getTime() - new Date(b.waktu_mulai).getTime())
      .slice(0, 5),
    latestResults,
  };
}
