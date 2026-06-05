import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getActiveUser } from "@/lib/auth";
import { getSharedExams } from "@/app/actions/exam-access";
import DashboardLayout from "@/components/layout/dashboard-layout";
import SharedExamsSection from "@/components/exam/SharedExamsSection";
import PageHeader from "@/components/ui/page-header";
import EmptyState from "@/components/ui/empty-state";

export const metadata: Metadata = {
  title: "Ujian Dibagikan — Guru",
};

export default async function TeacherSharedExamsPage() {
  const session = await getActiveUser();
  if (!session) redirect("/login");
  if (session.profile.role !== "teacher") redirect("/unauthorized");

  const sharedExams = await getSharedExams();

  return (
    <DashboardLayout role="teacher" userName={session.profile.full_name}>
      <div className="mb-6">
        <PageHeader
          eyebrow="Kolaborasi"
          title="Ujian Dibagikan"
          description="Ujian dari guru/admin lain yang dibagikan untuk Anda kelola rekapnya (lihat hasil, ekspor, monitor, nilai essay). Anda tidak bisa mengubah atau menghapus ujian ini."
          icon={
            <svg viewBox="0 0 20 20" fill="currentColor" className="h-6 w-6">
              <path d="M13 4.5a2.5 2.5 0 1 1 .702 1.737L6.97 9.604a2.518 2.518 0 0 1 0 .792l6.733 3.367a2.5 2.5 0 1 1-.671 1.341l-6.733-3.367a2.5 2.5 0 1 1 0-3.475l6.733-3.366A2.52 2.52 0 0 1 13 4.5Z" />
            </svg>
          }
        />
      </div>

      {sharedExams.length === 0 ? (
        <EmptyState
          title="Belum ada ujian dibagikan"
          description="Saat admin atau guru lain membagikan akses rekap ujian ke Anda, ujiannya akan muncul di sini."
        />
      ) : (
        <SharedExamsSection exams={sharedExams} basePath="/teacher/exams" />
      )}
    </DashboardLayout>
  );
}
