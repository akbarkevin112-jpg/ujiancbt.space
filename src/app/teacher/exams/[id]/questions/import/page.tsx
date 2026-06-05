import type { Metadata } from "next";
import { redirect } from "next/navigation";
import Link from "next/link";
import { getActiveUser } from "@/lib/auth";
import { teacherHasEditGrant } from "@/lib/exam-access";
import UnifiedImporter from "@/components/question/UnifiedImporter";
import { getExamById } from "@/app/actions/exam";

export const metadata: Metadata = {
  title: "Import Soal — Guru",
};

export default async function TeacherImportQuestionsPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id: examId } = await params;

  const session = await getActiveUser();
  if (!session) redirect("/login");
  if (session.profile.role !== "teacher") redirect("/unauthorized");

  const exam = await getExamById(examId);

  if (!exam) {
    return (
      <main className="flex flex-1 flex-col items-center justify-center p-6">
        <div className="rounded-xl border border-[var(--color-danger)]/30 bg-[var(--color-danger-bg)] px-6 py-4 text-sm text-[var(--color-danger-fg)]">
          Ujian tidak ditemukan
        </div>
      </main>
    );
  }

  if (exam.created_by !== session.user.id && !(await teacherHasEditGrant(examId, session.user.id))) {
    return (
      <main className="flex flex-1 flex-col items-center justify-center p-6">
        <div className="rounded-xl border border-[var(--color-danger)]/30 bg-[var(--color-danger-bg)] px-6 py-4 text-sm text-[var(--color-danger-fg)]">
          Anda tidak memiliki akses ke ujian ini
        </div>
      </main>
    );
  }

  if (exam.tipe_ujian !== "internal") {
    return (
      <main className="flex flex-1 flex-col items-center justify-center p-6">
        <div className="rounded-xl border border-[var(--color-warning)]/30 bg-[var(--color-warning-bg)] px-6 py-4 text-sm text-[var(--color-warning-fg)]">
          Import soal hanya didukung untuk tipe ujian internal.
        </div>
        <Link
          href={`/teacher/exams`}
          className="mt-4 text-sm text-[var(--color-primary-light)] hover:underline"
        >
          &larr; Kembali ke Daftar Ujian
        </Link>
      </main>
    );
  }

  return (
    <main className="flex flex-1 flex-col p-6">
      <div className="mb-6">
        <Link
          href={`/teacher/exams/${examId}/questions`}
          className="text-xs text-[var(--color-text-muted)] hover:text-[var(--color-primary-light)]"
        >
          &larr; Kembali ke Kelola Soal
        </Link>
        <h1 className="mt-1 text-2xl font-bold">Import Soal</h1>
        <p className="mt-0.5 text-sm text-[var(--color-text-muted)]">
          {exam.mapel}
        </p>
      </div>

      <UnifiedImporter examId={examId} basePath={`/teacher/exams/${examId}/questions`} />
    </main>
  );
}
