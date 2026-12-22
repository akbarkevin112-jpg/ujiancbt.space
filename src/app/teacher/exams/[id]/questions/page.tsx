import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { getExamById } from "@/app/actions/exam";
import { getQuestionsByExam } from "@/app/actions/question";
import QuestionList from "@/components/question/QuestionList";
import ExamNav from "@/components/exam/ExamNav";
import Icon from "@/components/ui/icon";
import DashboardLayout from "@/components/layout/dashboard-layout";
import { getActiveUser, isProfileActive } from "@/lib/auth";
import { teacherHasEditGrant } from "@/lib/exam-access";

export const metadata: Metadata = {
  title: "Kelola Soal - Guru",
};

export default async function TeacherExamQuestionsPage({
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

  if (!exam || exam.tipe_ujian !== "internal") {
    notFound();
  }
  // PEMBUAT atau guru yang diberi AKSES EDIT boleh kelola soal.
  if (exam.created_by !== session.user.id && !(await teacherHasEditGrant(id, session.user.id))) {
    redirect("/teacher/exams");
  }

  const questions = await getQuestionsByExam(id);

  return (
    <DashboardLayout role="teacher" userName={session.profile.full_name}>
      <ExamNav examId={id} basePath="/teacher/exams" isInternal={exam.tipe_ujian === "internal"} exam={exam}
        actions={
          <Link
            href={`/teacher/exams/${id}/preview`}
            className="inline-flex items-center gap-2 rounded-[var(--radius-md)] border border-[var(--color-border-light)] bg-[var(--color-surface)] px-4 py-2 text-[15px] font-medium text-[var(--color-text)] transition-colors hover:bg-[var(--color-surface-hover)]"
          >
            <Icon name="eye" size={16} />
            Pratinjau sebagai siswa
          </Link>
        }
      />

      <QuestionList questions={questions} exam={exam} basePath={`/teacher/exams/${id}`} />
    </DashboardLayout>
  );
}
