import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getExamById } from "@/app/actions/exam";
import QuestionForm from "@/components/question/QuestionForm";

export const metadata: Metadata = {
  title: "Buat Soal - Admin",
};

export default async function AdminCreateQuestionPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const exam = await getExamById(id);

  if (!exam || exam.tipe_ujian !== "internal") {
    notFound();
  }

  return (
    <main className="flex flex-1 flex-col p-6">
      <div className="mb-6">
        <h1 className="text-2xl font-bold">Buat Soal Baru</h1>
        <p className="text-sm text-[var(--color-text-muted)]">
          Tambah soal baru untuk ujian: {exam.mapel}
        </p>
      </div>

      <div className="max-w-3xl">
        <QuestionForm 
          examId={id} 
          basePath={`/admin/exams/${id}`} 
          examAllowedExtensions={exam.allowed_extensions || []} 
        />
      </div>
    </main>
  );
}
