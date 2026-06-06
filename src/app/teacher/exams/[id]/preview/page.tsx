import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { getExamById } from "@/app/actions/exam";
import { getQuestionsByExam } from "@/app/actions/question";
import ExamPreview from "@/components/exam/ExamPreview";
import { getActiveUser, isProfileActive } from "@/lib/auth";
import { teacherHasEditGrant } from "@/lib/exam-access";

export const metadata: Metadata = {
  title: "Pratinjau Ujian - Guru",
};

export default async function TeacherExamPreviewPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const session = await getActiveUser();
  if (!session) redirect("/login");
  if (!isProfileActive(session.profile)) redirect("/pending-approval");
  if (session.profile.role !== "teacher") redirect("/unauthorized");

  const exam = await getExamById(id);
  if (!exam || exam.tipe_ujian !== "internal") notFound();
  if (exam.created_by !== session.user.id && !(await teacherHasEditGrant(id, session.user.id))) {
    redirect("/teacher/exams");
  }

  const questions = await getQuestionsByExam(id);

  return <ExamPreview questions={questions} mapel={exam.mapel} backHref={`/teacher/exams/${id}/questions`} />;
}
