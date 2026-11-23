import type { Metadata } from "next";
import { redirect } from "next/navigation";
import ExamForm from "@/components/exam/ExamForm";
import DashboardLayout from "@/components/layout/dashboard-layout";
import PageHeader from "@/components/ui/page-header";
import { getActiveUser, isProfileActive } from "@/lib/auth";
import { getLimitsFor } from "@/lib/entitlements";
import { getExamFolders } from "@/app/actions/exam-folders";
import { EXAM_CATEGORIES, type ExamCategory } from "@/types";

export const metadata: Metadata = {
  title: "Buat Ujian Baru - Admin",
};

export default async function AdminCreateExamPage({
  searchParams,
}: {
  searchParams: Promise<{ kategori?: string; folder?: string }>;
}) {
  const session = await getActiveUser();
  if (!session) redirect("/login");
  if (!isProfileActive(session.profile)) redirect("/pending-approval");
  if (session.profile.role !== "admin" && session.profile.role !== "teacher_solo") redirect("/unauthorized");

  const sp = await searchParams;
  const defaultCategory = (EXAM_CATEGORIES as string[]).includes(sp?.kategori ?? "")
    ? (sp!.kategori as ExamCategory)
    : undefined;

  const [limits, folders] = await Promise.all([
    getLimitsFor(session.profile.institution_id),
    getExamFolders(),
  ]);
  // Buat dari daftar yang sedang difilter per folder → folder itu dipra-pilih.
  const defaultFolderId = folders.some((f) => f.id === sp?.folder) ? sp!.folder : undefined;

  return (
    <DashboardLayout role="admin" isSolo={session.profile.role === "teacher_solo"} userName={session.profile.full_name}>
      <div className="mb-6">
        <PageHeader
          eyebrow="Workspace Ujian"
          title="Buat Ujian Baru"
          description="Siapkan mode ujian, jadwal, token masuk, kode pengawas, dan alat bantu dalam satu layar kerja."
        />
      </div>

      <ExamForm basePath="/admin/exams" defaultCategory={defaultCategory} canRoster={limits.canRoster} canMinigame={limits.canMinigame} folders={folders} defaultFolderId={defaultFolderId} />
    </DashboardLayout>
  );
}
