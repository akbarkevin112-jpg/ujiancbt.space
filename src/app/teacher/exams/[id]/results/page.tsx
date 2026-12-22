import type { Metadata } from "next";
import { redirect } from "next/navigation";
import Link from "next/link";
import { getActiveUser } from "@/lib/auth";
import { teacherHasEditGrant } from "@/lib/exam-access";
import { getLimitsFor } from "@/lib/entitlements";
import { getExamResults } from "@/app/actions/results";
import ResultsTable from "@/components/monitor/ResultsTable";
import QuestionRecapPanel from "@/components/monitor/QuestionRecapPanel";
import ScoreDistribution from "@/components/monitor/ScoreDistribution";
import { getQuestionRecap } from "@/app/actions/question-recap";
import ExamNav from "@/components/exam/ExamNav";
import DashboardLayout from "@/components/layout/dashboard-layout";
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
      <DashboardLayout role="teacher" userName={session.profile.full_name}>
        <div className="flex flex-col items-center justify-center py-16">
        <div className="rounded-xl border border-[var(--color-danger)]/30 bg-[var(--color-danger-bg)] px-6 py-4 text-sm text-[var(--color-danger-fg)]">
          {result.error ?? "Gagal memuat hasil ujian"}
        </div>
        <Link
          href="/teacher/exams"
          className="mt-4 text-sm text-[var(--color-primary-light)] hover:underline"
        >
          &larr; Kembali ke Daftar Ujian
        </Link>
      </div>
      </DashboardLayout>
    );
  }

  const { exam, results } = result.data;
  const canManage =
    exam.created_by === session.user.id || (await teacherHasEditGrant(exam.id, session.user.id));
  const limits = await getLimitsFor(exam.institution_id);
  const pendingEssay = results.filter((r) => r.has_pending_essay).length;
  const recap = exam.tipe_ujian === "internal" ? await getQuestionRecap(examId) : null;

  return (
    <DashboardLayout role="teacher" userName={session.profile.full_name}>
      <ExamNav examId={examId} basePath="/teacher/exams" isInternal={exam.tipe_ujian === "internal"} canManage={canManage} exam={exam}
        pendingGrading={exam.tipe_ujian === "internal" ? pendingEssay : 0}
        actions={exam.tipe_ujian === "internal" && results.length > 0 ? <ExportMenu examId={exam.id} canExportDocs={limits.canExportDocs} /> : undefined}
      />
      {exam.tipe_ujian === "internal" && pendingEssay > 0 && (
        <div
          role="status"
          className="mb-5 flex flex-wrap items-center gap-x-4 gap-y-2 rounded-[var(--radius-lg)] border border-[var(--color-danger)]/30 bg-[var(--color-danger-bg)] px-4 py-3 text-[15px] text-[var(--color-danger-fg)]"
        >
          <p className="flex-1">
            <strong className="font-semibold">{pendingEssay} siswa</strong> punya jawaban essay yang belum dinilai. Nilai mereka di bawah masih sementara.
          </p>
          <Link
            href={`/teacher/exams/${exam.id}/grade`}
            className="rounded-[var(--radius-md)] bg-[var(--color-danger)] px-3.5 py-1.5 text-sm font-medium text-white transition-opacity hover:opacity-90"
          >
            Koreksi essay
          </Link>
        </div>
      )}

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
        <div className="space-y-6">
          <ResultsTable results={results} kkm={exam.kkm} />
          <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
            {recap?.data && <QuestionRecapPanel examId={examId} canManage={canManage} recap={recap.data} />}
            <ScoreDistribution results={results} kkm={exam.kkm ?? 75} />
          </div>
        </div>
      )}
    </DashboardLayout>
  );
}
