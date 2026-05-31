import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getActiveUser } from "@/lib/auth";
import { getExams } from "@/app/actions/exam";
import DashboardLayout from "@/components/layout/dashboard-layout";
import ExamList from "@/components/exam/ExamList";

export const metadata: Metadata = {
  title: "Daftar Ujian - Guru",
};

export default async function TeacherExamsPage() {
  const session = await getActiveUser();
  if (!session) redirect("/login");
  if (session.profile.role !== "teacher") redirect("/unauthorized");

  const exams = await getExams();

  return (
    <DashboardLayout role="teacher" userName={session.profile.full_name}>
      <div className="mb-6">
        <h1 className="text-2xl font-bold">Ujian Saya</h1>
        <p className="mt-1 text-sm text-[var(--color-text-muted)]">
          Kelola ujian yang Anda buat.
        </p>
      </div>

      <ExamList exams={exams} basePath="/teacher/exams" />
    </DashboardLayout>
  );
}
