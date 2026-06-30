import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { getExamById } from "@/app/actions/exam";
import { getQuestionsByExam } from "@/app/actions/question";
import ExamPreview from "@/components/exam/ExamPreview";
import { getActiveUser, isProfileActive } from "@/lib/auth";

export const metadata: Metadata = {
  title: "Pratinjau Ujian - Admin",
};

export default async function AdminExamPreviewPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const session = await getActiveUser();
  if (!session) redirect("/login");
  if (!isProfileActive(session.profile)) redirect("/pending-approval");
  if (session.profile.role !== "admin" && session.profile.role !== "teacher_solo") redirect("/unauthorized");

  const exam = await getExamById(id);
  if (!exam || exam.tipe_ujian !== "internal") notFound();

  const questions = await getQuestionsByExam(id);

  return <ExamPreview questions={questions} mapel={exam.mapel} backHref={`/admin/exams/${id}/questions`} />;
}
