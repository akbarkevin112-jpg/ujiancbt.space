import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { getExamById } from "@/app/actions/exam";
import { getQuestionById } from "@/app/actions/question";
import ExamNav from "@/components/exam/ExamNav";
import DashboardLayout from "@/components/layout/dashboard-layout";
import QuestionForm from "@/components/question/QuestionForm";
import { getActiveUser, isProfileActive } from "@/lib/auth";

export const metadata: Metadata = {
  title: "Edit Soal - Admin",
};

export default async function AdminEditQuestionPage({
  params,
}: {
  params: Promise<{ id: string; qId: string }>;
}) {
  const { id, qId } = await params;
  const session = await getActiveUser();
  if (!session) redirect("/login");
  if (!isProfileActive(session.profile)) redirect("/pending-approval");
  if (session.profile.role !== "admin" && session.profile.role !== "teacher_solo") redirect("/unauthorized");
  
  const exam = await getExamById(id);
  if (!exam || exam.tipe_ujian !== "internal") {
    notFound();
  }

  const question = await getQuestionById(qId);
  if (!question || question.exam_id !== id) {
    notFound();
  }

  return (
    <DashboardLayout role="admin" isSolo={session.profile.role === "teacher_solo"} userName={session.profile.full_name}>
      <ExamNav examId={id} basePath="/admin/exams" isInternal={exam.tipe_ujian === "internal"} />
      <div className="mb-6">
        <p className="text-xs font-semibold uppercase tracking-wider text-[var(--color-primary-light)]">
          Workspace Soal
        </p>
        <h1 className="mt-1 text-2xl font-bold">Edit Soal</h1>
        <p className="mt-1 max-w-3xl text-sm leading-6 text-[var(--color-text-muted)]">
          Perbarui pertanyaan, kunci jawaban, rangkaian, dan ekstensi soal untuk {exam.mapel}.
        </p>
      </div>

      <QuestionForm
        initialData={question}
        examId={id}
        basePath={`/admin/exams/${id}`}
        examAllowedExtensions={exam.allowed_extensions || []}
      />
    </DashboardLayout>
  );
}
