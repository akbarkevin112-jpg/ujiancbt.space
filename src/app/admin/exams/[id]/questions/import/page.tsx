import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { getExamById } from "@/app/actions/exam";
import ExamNav from "@/components/exam/ExamNav";
import DashboardLayout from "@/components/layout/dashboard-layout";
import UnifiedImporter from "@/components/question/UnifiedImporter";
import { getActiveUser, isProfileActive } from "@/lib/auth";

export const metadata: Metadata = {
  title: "Impor Soal - Admin",
};

export default async function AdminImportQuestionsPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id: examId } = await params;

  const session = await getActiveUser();
  if (!session) redirect("/login");
  if (!isProfileActive(session.profile)) redirect("/pending-approval");
  if (session.profile.role !== "admin" && session.profile.role !== "teacher_solo") redirect("/unauthorized");

  const exam = await getExamById(examId);
  // Impor hanya untuk ujian internal (soal disimpan di aplikasi).
  if (!exam || exam.tipe_ujian !== "internal") notFound();

  return (
    <DashboardLayout role="admin" isSolo={session.profile.role === "teacher_solo"} userName={session.profile.full_name}>
      <ExamNav examId={examId} basePath="/admin/exams" isInternal exam={exam} />
      <UnifiedImporter examId={examId} basePath={`/admin/exams/${examId}/questions`} />
    </DashboardLayout>
  );
}
