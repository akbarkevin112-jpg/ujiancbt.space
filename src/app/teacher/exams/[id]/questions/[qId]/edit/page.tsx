import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getExamById } from "@/app/actions/exam";
import { getQuestionById } from "@/app/actions/question";
import QuestionForm from "@/components/question/QuestionForm";

export const metadata: Metadata = {
  title: "Edit Soal - Guru",
};

export default async function TeacherEditQuestionPage({
  params,
}: {
  params: Promise<{ id: string; qId: string }>;
}) {
  const { id, qId } = await params;
  
  const exam = await getExamById(id);
  if (!exam || exam.tipe_ujian !== "internal") {
    notFound();
  }

  const question = await getQuestionById(qId);
  if (!question) {
    notFound();
  }

  return (
    <main className="flex flex-1 flex-col p-6">
      <div className="mb-6">
        <h1 className="text-2xl font-bold">Edit Soal</h1>
        <p className="text-sm text-[var(--color-text-muted)]">
          Perbarui teks soal dan opsi jawaban di bawah ini.
        </p>
      </div>

      <div className="w-full">
        <QuestionForm 
          initialData={question} 
          examId={id} 
          basePath={`/teacher/exams/${id}`} 
          examAllowedExtensions={exam.allowed_extensions || []} 
        />
      </div>
    </main>
  );
}
