import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { getExamById } from "@/app/actions/exam";
import { getQuestionsByExam } from "@/app/actions/question";
import QuestionList from "@/components/question/QuestionList";
import ExamNav from "@/components/exam/ExamNav";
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
      <ExamNav examId={id} basePath="/teacher/exams" isInternal={exam.tipe_ujian === "internal"} kategori={exam.kategori ?? undefined} />
      <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-[var(--color-primary-light)]">
            Workspace Soal
          </p>
          <h1 className="mt-1 text-2xl font-bold">Kelola Soal: {exam.mapel}</h1>
          <p className="mt-1 max-w-3xl text-sm leading-6 text-[var(--color-text-muted)]">
            Susun soal, cek total bobot, cari item tertentu, dan pastikan kunci
            jawaban siap sebelum ujian dibuka.
          </p>
        </div>
        <Link
          href={`/teacher/exams/${id}/preview`}
          className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-[var(--color-primary)]/40 bg-[var(--color-primary)]/10 px-4 py-2 text-sm font-semibold text-[var(--color-primary-light)] transition-colors hover:bg-[var(--color-primary)]/15"
        >
          <svg viewBox="0 0 20 20" fill="currentColor" className="h-4 w-4">
            <path d="M10 12.5a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5Z" />
            <path fillRule="evenodd" d="M.664 10.59a1.65 1.65 0 0 1 0-1.18 10.003 10.003 0 0 1 18.672 0 1.65 1.65 0 0 1 0 1.18 10.003 10.003 0 0 1-18.672 0ZM14 10a4 4 0 1 1-8 0 4 4 0 0 1 8 0Z" clipRule="evenodd" />
          </svg>
          Pratinjau Ujian
        </Link>
      </div>

      <QuestionList questions={questions} exam={exam} basePath={`/teacher/exams/${id}`} />
    </DashboardLayout>
  );
}
