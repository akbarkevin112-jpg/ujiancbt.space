import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getActiveUser } from "@/lib/auth";
import { getMonitorPayload } from "@/app/actions/monitor";
import MonitorTable from "@/components/monitor/MonitorTable";
import Link from "next/link";
import DashboardLayout from "@/components/layout/dashboard-layout";
import ErrorState from "@/components/ui/error-state";
import ExamNav from "@/components/exam/ExamNav";

export const metadata: Metadata = {
  title: "Live Monitoring — Admin",
  description: "Pantau progres siswa secara realtime.",
};

export default async function AdminMonitorPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id: examId } = await params;

  const session = await getActiveUser();
  if (!session) redirect("/login");
  if (session.profile.role !== "admin" && session.profile.role !== "teacher_solo") redirect("/unauthorized");

  const result = await getMonitorPayload(examId);

  if (result.error || !result.data) {
    return (
      <DashboardLayout role="admin" isSolo={session.profile.role === "teacher_solo"} userName={session.profile.full_name}>
        <ErrorState message={result.error ?? "Gagal memuat data monitoring"} />
        <div className="mt-4 text-center">
          <Link href="/admin/exams" className="text-sm text-[var(--color-primary-light)] hover:underline">
            &larr; Kembali ke Daftar Ujian
          </Link>
        </div>
      </DashboardLayout>
    );
  }

  const { exam, totalQuestions, totalBobot, sessions, sebQuitCode, codes, serverTime } = result.data;

  return (
    <DashboardLayout role="admin" isSolo={session.profile.role === "teacher_solo"} userName={session.profile.full_name}>
      <ExamNav
        examId={examId}
        basePath="/admin/exams"
        isInternal={exam.tipe_ujian === "internal"}
        exam={exam}
      />

      {/* Monitor Table */}
      <MonitorTable
        examId={examId}
        initialSessions={sessions}
        totalQuestions={totalQuestions}
        totalBobot={totalBobot}
        waktuMulai={exam.waktu_mulai}
        waktuSelesai={exam.waktu_selesai}
        durasiPerSiswa={exam.durasi_per_siswa ?? null}
        initialSebQuitCode={sebQuitCode}
        codes={codes ?? null}
        serverTime={serverTime}
      />
    </DashboardLayout>
  );
}
