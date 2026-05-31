import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getExamById } from "@/app/actions/exam";
import { getQuestionsByExam } from "@/app/actions/question";
import QuestionList from "@/components/question/QuestionList";
import ExamNav from "@/components/exam/ExamNav";

export const metadata: Metadata = {
  title: "Kelola Soal - Guru",
};

export default async function TeacherExamQuestionsPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const exam = await getExamById(id);

  if (!exam || exam.tipe_ujian !== "internal") {
    notFound();
  }

  const questions = await getQuestionsByExam(id);

  return (
    <main className="flex flex-1 flex-col p-6">
      <ExamNav examId={id} basePath="/teacher/exams" isInternal={exam.tipe_ujian === "internal"} />
      <div className="mb-6">
        <h1 className="text-2xl font-bold">Kelola Soal: {exam.mapel}</h1>
        <p className="text-sm text-[var(--color-text-muted)]">
          Manajemen soal untuk ujian ini. Total skor disarankan 100.
        </p>
      </div>

      <QuestionList questions={questions} exam={exam} basePath={`/teacher/exams/${id}`} />
    </main>
  );
}
