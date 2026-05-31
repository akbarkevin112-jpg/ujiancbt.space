import type { Metadata } from "next";
import { notFound } from "next/navigation";
import ExamForm from "@/components/exam/ExamForm";
import { getExamById } from "@/app/actions/exam";
import ExamNav from "@/components/exam/ExamNav";

export const metadata: Metadata = {
  title: "Edit Ujian - Guru",
};

export default async function TeacherEditExamPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const exam = await getExamById(id);

  if (!exam) {
    notFound();
  }

  return (
    <main className="flex flex-1 flex-col p-6">
      <ExamNav examId={id} basePath="/teacher/exams" isInternal={exam.tipe_ujian === "internal"} />
      <div className="mb-6">
        <h1 className="text-2xl font-bold">Edit Ujian</h1>
        <p className="text-sm text-[var(--color-text-muted)]">
          Perbarui informasi ujian ini.
        </p>
      </div>

      <div className="max-w-3xl">
        <ExamForm initialData={exam} basePath="/teacher/exams" />
      </div>
    </main>
  );
}
