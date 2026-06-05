import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getActiveUser } from "@/lib/auth";
import { getExams } from "@/app/actions/exam";
import { getSharedExams } from "@/app/actions/exam-access";
import DashboardLayout from "@/components/layout/dashboard-layout";
import ExamList from "@/components/exam/ExamList";
import SharedExamsSection from "@/components/exam/SharedExamsSection";
import PageHeader from "@/components/ui/page-header";

export const metadata: Metadata = {
  title: "Daftar Ujian - Guru",
};

export default async function TeacherExamsPage({
  searchParams,
}: {
  searchParams: Promise<{ kategori?: string }>;
}) {
  const session = await getActiveUser();
  if (!session) redirect("/login");
  if (session.profile.role !== "teacher") redirect("/unauthorized");

  const { kategori } = await searchParams;
  const [exams, sharedExams] = await Promise.all([getExams(), getSharedExams()]);

  return (
    <DashboardLayout role="teacher" userName={session.profile.full_name}>
      <div className="mb-6">
        <PageHeader
          eyebrow="Manajemen"
          title="Ujian Saya"
          description="Kelola ujian yang Anda buat."
          icon={
            <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20" fill="currentColor" className="h-6 w-6">
              <path fillRule="evenodd" d="M3 3.5A1.5 1.5 0 0 1 4.5 2h6.879a1.5 1.5 0 0 1 1.06.44l4.122 4.12A1.5 1.5 0 0 1 17 7.622V16.5a1.5 1.5 0 0 1-1.5 1.5h-11A1.5 1.5 0 0 1 3 16.5v-13Z" clipRule="evenodd" />
            </svg>
          }
        />
      </div>

      <SharedExamsSection exams={sharedExams} basePath="/teacher/exams" />

      <ExamList key={kategori ?? "all"} exams={exams} basePath="/teacher/exams" initialCategory={kategori} />
    </DashboardLayout>
  );
}
