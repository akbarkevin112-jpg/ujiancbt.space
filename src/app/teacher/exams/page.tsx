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
  title: "Daftar Ujian - Guru",
};

export default async function TeacherExamsPage({
  searchParams,
}: {
  searchParams: Promise<{ kategori?: string; koreksi?: string }>;
}) {
  const session = await getActiveUser();
  if (!session) redirect("/login");
  if (session.profile.role !== "teacher") redirect("/unauthorized");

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
    <DashboardLayout role="teacher" userName={session.profile.full_name}>
      <div className="mb-6">
        <PageHeader
          title="Ujian saya"
          description="Dikelompokkan menurut tahapnya. Yang perlu dikerjakan sekarang ada di atas."
        />
      </div>

      <ExamList
        key={`${kategori ?? "all"}-${needsGrading ? "koreksi" : ""}`}
        exams={exams}
        basePath="/teacher/exams"
        initialCategory={kategori}
        canShareExam={limits.canShareExam}
        folders={folders}
        pendingGrading={pendingGrading}
        initialNeedsGrading={needsGrading}
      />
    </DashboardLayout>
  );
}
