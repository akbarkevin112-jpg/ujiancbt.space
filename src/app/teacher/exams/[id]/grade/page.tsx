import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { getActiveUser } from "@/lib/auth";
import { teacherHasEditGrant } from "@/lib/exam-access";
import { getExamById } from "@/app/actions/exam";
import { getExamResults } from "@/app/actions/results";
import ExamNav from "@/components/exam/ExamNav";
import GradingList from "@/components/monitor/GradingList";

export const metadata: Metadata = {
  title: "Koreksi Essay - Guru",
};

export default async function TeacherGradePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const session = await getActiveUser();
  if (!session) redirect("/login");
  if (session.profile.role !== "teacher") redirect("/unauthorized");

  // getExamById via RLS: pembuat ATAU guru yang di-grant bisa membaca.
  const exam = await getExamById(id);
  if (!exam || exam.tipe_ujian !== "internal") {
    notFound();
  }

  const result = await getExamResults(id);
  if (result.error || !result.data) {
    return (
      <main className="flex flex-1 flex-col p-6">
        <div className="rounded-xl border border-[var(--color-danger)]/30 bg-[var(--color-danger-bg)] px-6 py-4 text-sm text-[var(--color-danger-fg)]">
          {result.error ?? "Gagal memuat data hasil ujian."}
        </div>
      </main>
    );
  }

  const canManage =
    exam.created_by === session.user.id || (await teacherHasEditGrant(exam.id, session.user.id));
  const pendingResults = result.data.results.filter((r) => r.has_pending_essay);

  return (
    <main className="flex flex-1 flex-col p-6">
      <ExamNav examId={id} basePath="/teacher/exams" isInternal={true} canManage={canManage} kategori={exam.kategori ?? undefined} />

      <div className="mb-6">
        <h1 className="text-2xl font-bold">Koreksi Jawaban Uraian / Essay</h1>
        <p className="text-sm text-[var(--color-text-muted)]">
          Ujian {exam.mapel}. Terdapat {pendingResults.length} siswa yang butuh koreksi.
        </p>
      </div>

      <GradingList examId={id} results={pendingResults} basePath="/teacher/exams" />
    </main>
  );
}
