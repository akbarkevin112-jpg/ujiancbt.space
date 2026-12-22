import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import ExamForm from "@/components/exam/ExamForm";
import { getExamById } from "@/app/actions/exam";
import ExamNav from "@/components/exam/ExamNav";
import DashboardLayout from "@/components/layout/dashboard-layout";
import { getActiveUser, isProfileActive } from "@/lib/auth";
import { getLimitsFor } from "@/lib/entitlements";
import { getExamFolders } from "@/app/actions/exam-folders";

export const metadata: Metadata = {
  title: "Edit Ujian - Admin",
};

export default async function AdminEditExamPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const session = await getActiveUser();
  if (!session) redirect("/login");
  if (!isProfileActive(session.profile)) redirect("/pending-approval");
  if (session.profile.role !== "admin" && session.profile.role !== "teacher_solo") redirect("/unauthorized");

  const exam = await getExamById(id);

  if (!exam) {
    notFound();
  }

  const [limits, folders] = await Promise.all([
    getLimitsFor(exam.institution_id ?? session.profile.institution_id),
    getExamFolders(),
  ]);

  return (
    <DashboardLayout role="admin" isSolo={session.profile.role === "teacher_solo"} userName={session.profile.full_name}>
      <ExamNav examId={id} basePath="/admin/exams" isInternal={exam.tipe_ujian === "internal"} exam={exam} />

      <ExamForm initialData={exam} basePath="/admin/exams" canRoster={limits.canRoster} canMinigame={limits.canMinigame} folders={folders} />
    </DashboardLayout>
  );
}
