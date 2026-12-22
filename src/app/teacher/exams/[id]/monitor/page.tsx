import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getActiveUser } from "@/lib/auth";
import { teacherHasEditGrant } from "@/lib/exam-access";
import { getMonitorPayload } from "@/app/actions/monitor";
import MonitorTable from "@/components/monitor/MonitorTable";
import Link from "next/link";
import DashboardLayout from "@/components/layout/dashboard-layout";
import ErrorState from "@/components/ui/error-state";
import ExamNav from "@/components/exam/ExamNav";

export const metadata: Metadata = {
  title: "Live Monitoring — Guru",
  description: "Pantau progres siswa secara realtime.",
};

export default async function TeacherMonitorPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id: examId } = await params;

  const session = await getActiveUser();
  if (!session) redirect("/login");
  if (session.profile.role !== "teacher") redirect("/unauthorized");

  const result = await getMonitorPayload(examId);

  if (result.error || !result.data) {
    return (
      <DashboardLayout role="teacher" userName={session.profile.full_name}>
        <ErrorState message={result.error ?? "Gagal memuat data monitoring"} />
        <div className="mt-4 text-center">
          <Link href="/teacher/exams" className="text-sm text-[var(--color-primary-light)] hover:underline">
            &larr; Kembali ke Daftar Ujian
          </Link>
        </div>
      </DashboardLayout>
    );
  }

  const { exam, totalQuestions, totalBobot, sessions, sebQuitCode, codes, serverTime } = result.data;
  // Guru yang hanya diberi akses rekap tidak melihat tab Soal/Pengaturan.
  const canManage =
    exam.created_by === session.user.id || (await teacherHasEditGrant(examId, session.user.id));

  return (
    <DashboardLayout role="teacher" userName={session.profile.full_name}>
      <ExamNav
        examId={examId}
        basePath="/teacher/exams"
        isInternal={exam.tipe_ujian === "internal"} canManage={canManage}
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
