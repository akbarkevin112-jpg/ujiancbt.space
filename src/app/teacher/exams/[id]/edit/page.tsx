import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import ExamForm from "@/components/exam/ExamForm";
import { getExamById } from "@/app/actions/exam";
import ExamNav from "@/components/exam/ExamNav";
import DashboardLayout from "@/components/layout/dashboard-layout";
import PageHeader from "@/components/ui/page-header";
import { getActiveUser, isProfileActive } from "@/lib/auth";
import { getLimitsFor } from "@/lib/entitlements";
import { getExamFolders } from "@/app/actions/exam-folders";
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

  const [limits, folders] = await Promise.all([
    getLimitsFor(exam.institution_id ?? session.profile.institution_id),
    getExamFolders(),
  ]);

  return (
    <DashboardLayout role="teacher" userName={session.profile.full_name}>
      <ExamNav examId={id} basePath="/teacher/exams" isInternal={exam.tipe_ujian === "internal"} kategori={exam.kategori ?? undefined} />
      <div className="mb-6">
        <PageHeader
          eyebrow="Workspace Ujian"
          title="Edit Ujian"
          description="Perbarui mode ujian, jadwal, token, kode pengawas, dan alat bantu tanpa meninggalkan konteks ujian."
        />
      </div>

      <ExamForm initialData={exam} basePath="/teacher/exams" canRoster={limits.canRoster} canMinigame={limits.canMinigame} folders={folders} />
    </DashboardLayout>
  );
}
