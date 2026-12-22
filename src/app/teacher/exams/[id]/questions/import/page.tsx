import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { getExamById } from "@/app/actions/exam";
import ExamNav from "@/components/exam/ExamNav";
import DashboardLayout from "@/components/layout/dashboard-layout";
import UnifiedImporter from "@/components/question/UnifiedImporter";
import { getActiveUser, isProfileActive } from "@/lib/auth";
import { teacherHasEditGrant } from "@/lib/exam-access";

export const metadata: Metadata = {
  title: "Impor Soal - Guru",
};

export default async function TeacherImportQuestionsPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id: examId } = await params;

  const session = await getActiveUser();
  if (!session) redirect("/login");
  if (!isProfileActive(session.profile)) redirect("/pending-approval");
  if (session.profile.role !== "teacher") redirect("/unauthorized");

  const exam = await getExamById(examId);
  // Impor hanya untuk ujian internal (soal disimpan di aplikasi).
  if (!exam || exam.tipe_ujian !== "internal") notFound();

  // PEMBUAT atau guru yang diberi AKSES EDIT boleh impor soal.
  if (exam.created_by !== session.user.id && !(await teacherHasEditGrant(examId, session.user.id))) {
    redirect("/teacher/exams");
  }

  return (
    <DashboardLayout role="teacher" userName={session.profile.full_name}>
      <ExamNav examId={examId} basePath="/teacher/exams" isInternal exam={exam} />
      <UnifiedImporter examId={examId} basePath={`/teacher/exams/${examId}/questions`} />
    </DashboardLayout>
  );
}
