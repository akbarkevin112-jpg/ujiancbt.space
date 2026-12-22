import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { getActiveUser } from "@/lib/auth";
import { teacherHasEditGrant } from "@/lib/exam-access";
import { getExamById } from "@/app/actions/exam";
import { getExamResults } from "@/app/actions/results";
import DashboardLayout from "@/components/layout/dashboard-layout";
import ExamNav from "@/components/exam/ExamNav";
import GradeQueue, { buildGradeQueue } from "@/components/monitor/GradeQueue";

export const metadata: Metadata = {
  title: "Koreksi essay — Guru",
};

/** Koreksi essay: langsung membuka siswa pertama yang menunggu; bila tak ada, ringkasannya. */
export default async function TeacherGradePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const session = await getActiveUser();
  if (!session) redirect("/login");
  if (session.profile.role !== "teacher") redirect("/unauthorized");

  // getExamById via RLS: pembuat, admin sekolah, atau guru yang di-grant.
  const exam = await getExamById(id);
  if (!exam || exam.tipe_ujian !== "internal") {
    notFound();
  }

  const canManage =
    exam.created_by === session.user.id || (await teacherHasEditGrant(exam.id, session.user.id));
  const result = await getExamResults(id);
  if (result.error || !result.data) {
    return (
      <DashboardLayout role="teacher" userName={session.profile.full_name}>
        <ExamNav examId={id} basePath="/teacher/exams" isInternal canManage={canManage} exam={exam} />
        <p className="rounded-[var(--radius-lg)] border border-[var(--color-danger)]/30 bg-[var(--color-danger-bg)] px-5 py-4 text-sm text-[var(--color-danger-fg)]">
          {result.error ?? "Gagal memuat data hasil ujian."}
        </p>
      </DashboardLayout>
    );
  }

  const { pending, done } = buildGradeQueue(result.data.results);
  if (pending.length > 0) {
    redirect(`/teacher/exams/${id}/grade/${pending[0].session_id}`);
  }

  return (
    <DashboardLayout role="teacher" userName={session.profile.full_name}>
      <ExamNav examId={id} basePath="/teacher/exams" isInternal canManage={canManage} exam={exam} />
      <div className="grid items-start gap-5 lg:grid-cols-[300px_minmax(0,1fr)]">
        {done.length > 0 && <GradeQueue baseHref={`/teacher/exams/${id}/grade`} pending={[]} done={done} />}
        <section className="rounded-[var(--radius-xl)] border border-[var(--color-border)] bg-[var(--color-surface)] px-6 py-10 text-center lg:col-start-2">
          <h2 className="text-lg font-semibold">
            {done.length > 0 ? "Semua jawaban essay sudah dinilai" : "Belum ada jawaban untuk dikoreksi"}
          </h2>
          <p className="mt-1 text-[15px] text-[var(--color-text-muted)]">
            {done.length > 0
              ? "Nilai siswa sudah final. Pilih nama di samping bila ingin mengubah nilainya."
              : "Jawaban essay muncul di sini setelah siswa mengumpulkan ujian."}
          </p>
          {done.length > 0 && (
            <Link
              href={`/teacher/exams/${id}/results`}
              className="mt-5 inline-flex h-10 items-center rounded-[var(--radius-md)] bg-[var(--color-primary)] px-4 text-sm font-medium text-white hover:opacity-90"
            >
              Lihat hasil
            </Link>
          )}
        </section>
      </div>
    </DashboardLayout>
  );
}
