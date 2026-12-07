import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getActiveUser } from "@/lib/auth";
import { getLimitsFor } from "@/lib/entitlements";
import { getExams } from "@/app/actions/exam";
import { getExamFolders } from "@/app/actions/exam-folders";
import DashboardLayout from "@/components/layout/dashboard-layout";
import ExamList from "@/components/exam/ExamList";
import PageHeader from "@/components/ui/page-header";
import { createServiceClient } from "@/lib/supabase/server";
import { loadPendingGradingCounts } from "@/lib/services/pending-grading";

export const metadata: Metadata = {
  title: "Daftar Ujian - Admin",
};

export default async function AdminExamsPage({
  searchParams,
}: {
  searchParams: Promise<{ kategori?: string; koreksi?: string }>;
}) {
  const session = await getActiveUser();
  if (!session) redirect("/login");
  if (session.profile.role !== "admin" && session.profile.role !== "teacher_solo") redirect("/unauthorized");

  const { kategori, koreksi } = await searchParams;
  const [exams, limits, folders] = await Promise.all([
    getExams(),
    getLimitsFor(session.profile.institution_id),
    getExamFolders(),
  ]);
  // Penanda "Perlu koreksi" — hanya ujian internal yang sudah tersaring milik user ini.
  const pendingGrading = await loadPendingGradingCounts(
    createServiceClient(),
    exams.filter((exam) => exam.tipe_ujian === "internal").map((exam) => exam.id)
  );
  const needsGrading = koreksi === "1";

  return (
    <DashboardLayout role="admin" isSolo={session.profile.role === "teacher_solo"} userName={session.profile.full_name}>
      <div className="mb-6">
        <PageHeader
          eyebrow="Manajemen"
          title="Manajemen Ujian"
          description="Kelola semua data ujian di portal ini."
          icon={
            <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20" fill="currentColor" className="h-6 w-6">
              <path fillRule="evenodd" d="M3 3.5A1.5 1.5 0 0 1 4.5 2h6.879a1.5 1.5 0 0 1 1.06.44l4.122 4.12A1.5 1.5 0 0 1 17 7.622V16.5a1.5 1.5 0 0 1-1.5 1.5h-11A1.5 1.5 0 0 1 3 16.5v-13Z" clipRule="evenodd" />
            </svg>
          }
        />
      </div>

      <ExamList
        key={`${kategori ?? "all"}-${needsGrading ? "koreksi" : ""}`}
        exams={exams}
        basePath="/admin/exams"
        initialCategory={kategori}
        canShareExam={limits.canShareExam}
        folders={folders}
        canManageFolders
        pendingGrading={pendingGrading}
        initialNeedsGrading={needsGrading}
      />
    </DashboardLayout>
  );
}
