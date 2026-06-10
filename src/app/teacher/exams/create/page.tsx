import type { Metadata } from "next";
import { redirect } from "next/navigation";
import ExamForm from "@/components/exam/ExamForm";
import DashboardLayout from "@/components/layout/dashboard-layout";
import { getActiveUser, isProfileActive } from "@/lib/auth";
import { getLimitsFor } from "@/lib/entitlements";
import { EXAM_CATEGORIES, type ExamCategory } from "@/types";

export const metadata: Metadata = {
  title: "Buat Ujian Baru - Guru",
};

export default async function TeacherCreateExamPage({
  searchParams,
}: {
  searchParams: Promise<{ kategori?: string }>;
}) {
  const session = await getActiveUser();
  if (!session) redirect("/login");
  if (!isProfileActive(session.profile)) redirect("/pending-approval");
  if (session.profile.role !== "teacher") redirect("/unauthorized");

  const sp = await searchParams;
  const defaultCategory = (EXAM_CATEGORIES as string[]).includes(sp?.kategori ?? "")
    ? (sp!.kategori as ExamCategory)
    : undefined;

  const limits = await getLimitsFor(session.profile.institution_id);

  return (
    <DashboardLayout role="teacher" userName={session.profile.full_name}>
      <div className="mb-6">
        <p className="text-xs font-semibold uppercase tracking-wider text-[var(--color-primary-light)]">
          Workspace Ujian
        </p>
        <h1 className="mt-1 text-2xl font-bold">Buat Ujian Baru</h1>
        <p className="mt-1 max-w-3xl text-sm leading-6 text-[var(--color-text-muted)]">
          Siapkan mode ujian, jadwal, token masuk, kode pengawas, dan alat bantu
          dalam satu layar kerja.
        </p>
      </div>

      <ExamForm basePath="/teacher/exams" defaultCategory={defaultCategory} canRoster={limits.canRoster} canMinigame={limits.canMinigame} />
    </DashboardLayout>
  );
}
