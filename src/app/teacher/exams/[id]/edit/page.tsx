import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import ExamForm from "@/components/exam/ExamForm";
import { getExamById } from "@/app/actions/exam";
import ExamNav from "@/components/exam/ExamNav";
import DashboardLayout from "@/components/layout/dashboard-layout";
import { getActiveUser, isProfileActive } from "@/lib/auth";
import { getLimitsFor } from "@/lib/entitlements";
import { teacherHasEditGrant } from "@/lib/exam-access";

export const metadata: Metadata = {
  title: "Edit Ujian - Guru",
};

export default async function TeacherEditExamPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const session = await getActiveUser();
  if (!session) redirect("/login");
  if (!isProfileActive(session.profile)) redirect("/pending-approval");
  if (session.profile.role !== "teacher") redirect("/unauthorized");

  const exam = await getExamById(id);

  if (!exam) {
    notFound();
  }
  // PEMBUAT atau guru yang diberi AKSES EDIT. Akses rekap saja (atau tanpa grant)
  // tidak boleh mengedit — diarahkan kembali.
  if (exam.created_by !== session.user.id && !(await teacherHasEditGrant(id, session.user.id))) {
    redirect("/teacher/exams");
  }

  const limits = await getLimitsFor(exam.institution_id ?? session.profile.institution_id);

  return (
    <DashboardLayout role="teacher" userName={session.profile.full_name}>
      <ExamNav examId={id} basePath="/teacher/exams" isInternal={exam.tipe_ujian === "internal"} kategori={exam.kategori ?? undefined} />
      <div className="mb-6">
        <p className="text-xs font-semibold uppercase tracking-wider text-[var(--color-primary-light)]">
          Workspace Ujian
        </p>
        <h1 className="mt-1 text-2xl font-bold">Edit Ujian</h1>
        <p className="mt-1 max-w-3xl text-sm leading-6 text-[var(--color-text-muted)]">
          Perbarui mode ujian, jadwal, token, kode pengawas, dan alat bantu
          tanpa meninggalkan konteks ujian.
        </p>
      </div>

      <ExamForm initialData={exam} basePath="/teacher/exams" canRoster={limits.canRoster} canMinigame={limits.canMinigame} />
    </DashboardLayout>
  );
}
