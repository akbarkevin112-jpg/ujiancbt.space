import type { Metadata } from "next";
import { redirect } from "next/navigation";
import Link from "next/link";
import { getActiveUser } from "@/lib/auth";
import { teacherHasEditGrant } from "@/lib/exam-access";
import { getLimitsFor } from "@/lib/entitlements";
import { getExamResults } from "@/app/actions/results";
import ResultsTable from "@/components/monitor/ResultsTable";
import QuestionRecapPanel from "@/components/monitor/QuestionRecapPanel";
import { getQuestionRecap } from "@/app/actions/question-recap";
import ExamNav from "@/components/exam/ExamNav";
import ExportMenu from "@/components/exam/ExportMenu";

export const metadata: Metadata = {
  title: "Rekap Hasil Ujian — Guru",
  description: "Laporan rekapitulasi hasil ujian siswa.",
};

export default async function TeacherResultsPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id: examId } = await params;

  const session = await getActiveUser();
  if (!session) redirect("/login");
  if (session.profile.role !== "teacher") redirect("/unauthorized");

  const result = await getExamResults(examId);

    if (result.error || !result.data) {
    return (
      <main className="flex flex-1 flex-col items-center justify-center p-6">
        <div className="rounded-xl border border-[var(--color-danger)]/30 bg-[var(--color-danger-bg)] px-6 py-4 text-sm text-[var(--color-danger-fg)]">
          {result.error ?? "Gagal memuat hasil ujian"}
        </div>
        <Link
          href="/teacher/exams"
          className="mt-4 text-sm text-[var(--color-primary-light)] hover:underline"
        >
          &larr; Kembali ke Daftar Ujian
        </Link>
      </main>
    );
  }

  const { exam, results } = result.data;
  const canManage =
    exam.created_by === session.user.id || (await teacherHasEditGrant(exam.id, session.user.id));
  const limits = await getLimitsFor(exam.institution_id);
  const pendingEssay = results.filter((r) => r.has_pending_essay).length;
  const recap = exam.tipe_ujian === "internal" ? await getQuestionRecap(examId) : null;

  return (
    <main className="flex flex-1 flex-col p-6">
      <ExamNav examId={examId} basePath="/teacher/exams" isInternal={exam.tipe_ujian === "internal"} canManage={canManage} kategori={exam.kategori ?? undefined} />
      {/* Header */}
      <div className="mb-6 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <Link
            href={`/teacher/exams?kategori=${exam.kategori ?? "ulangan_harian"}`}
            className="text-xs text-[var(--color-text-muted)] hover:text-[var(--color-primary-light)]"
          >
            &larr; Daftar Ujian
          </Link>
          <h1 className="mt-1 text-2xl font-bold">Rekap Hasil Ujian</h1>
          <p className="mt-0.5 text-sm text-[var(--color-text-muted)]">
            {exam.mapel} · Tipe:{" "}
            <span className="uppercase text-[var(--color-primary-light)]">{exam.tipe_ujian}</span>
          </p>
        </div>
        <div className="flex gap-2">
          {exam.tipe_ujian === "internal" && pendingEssay > 0 && (
            <Link
              href={`/teacher/exams/${exam.id}/grade`}
              className="flex items-center gap-1.5 rounded-lg border border-[var(--color-warning)]/30 bg-[var(--color-warning-bg)] px-4 py-2 text-sm font-semibold text-[var(--color-warning-fg)] transition-colors hover:opacity-90"
            >
              Koreksi Essay ({pendingEssay})
            </Link>
          )}
          {exam.tipe_ujian === "internal" && results.length > 0 && (
            <ExportMenu examId={exam.id} canExportDocs={limits.canExportDocs} />
          )}
        </div>
      </div>

      {exam.tipe_ujian === "external" ? (
        <div className="flex flex-1 flex-col items-center justify-center rounded-xl border border-[var(--color-border)] bg-[var(--color-surface-light)] p-8 text-center">
          <svg
            xmlns="http://www.w3.org/2000/svg"
            viewBox="0 0 24 24"
            fill="currentColor"
            className="mb-4 h-12 w-12 text-[var(--color-text-muted)]"
          >
            <path
              fillRule="evenodd"
              d="M12 2.25a.75.75 0 0 1 .75.75v11.69l3.22-3.22a.75.75 0 1 1 1.06 1.06l-4.5 4.5a.75.75 0 0 1-1.06 0l-4.5-4.5a.75.75 0 1 1 1.06-1.06l3.22 3.22V3a.75.75 0 0 1 .75-.75Zm-9 13.5a.75.75 0 0 1 .75.75v2.25a1.5 1.5 0 0 0 1.5 1.5h13.5a1.5 1.5 0 0 0 1.5-1.5V16.5a.75.75 0 0 1 1.5 0v2.25a3 3 0 0 1-3 3H5.25a3 3 0 0 1-3-3V16.5a.75.75 0 0 1 .75-.75Z"
              clipRule="evenodd"
            />
          </svg>
          <h2 className="text-lg font-bold">Ujian Eksternal</h2>
          <p className="mt-2 max-w-md text-sm text-[var(--color-text-muted)]">
            Rekap nilai untuk ujian ini tidak dikelola oleh sistem CBT. Silakan periksa hasil ujian pada platform CBT eksternal yang Anda gunakan.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {recap?.data && <QuestionRecapPanel examId={examId} canManage={canManage} recap={recap.data} />}
          <ResultsTable results={results} kkm={exam.kkm} />
        </div>
      )}
    </main>
  );
}
