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

  const { editable, rekap } = await getSharedExams();
  const total = editable.length + rekap.length;

  return (
    <DashboardLayout role="teacher" userName={session.profile.full_name}>
      <div className="mb-6">
        <PageHeader
          eyebrow="Kolaborasi"
          title="Dibagikan ke saya"
          description="Ujian dari guru/admin lain yang dibagikan ke Anda — sebagian bisa Anda edit (ubah ujian & soal), sebagian hanya untuk kelola rekap (lihat hasil, ekspor, monitor, nilai essay)."
          icon={
            <svg viewBox="0 0 20 20" fill="currentColor" className="h-6 w-6">
              <path d="M13 4.5a2.5 2.5 0 1 1 .702 1.737L6.97 9.604a2.518 2.518 0 0 1 0 .792l6.733 3.367a2.5 2.5 0 1 1-.671 1.341l-6.733-3.367a2.5 2.5 0 1 1 0-3.475l6.733-3.366A2.52 2.52 0 0 1 13 4.5Z" />
            </svg>
          }
        />
      </div>

      {total === 0 ? (
        <EmptyState
          title="Belum ada ujian dibagikan"
          description="Saat admin atau guru lain membagikan akses ujian ke Anda, ujiannya akan muncul di sini."
        />
      ) : (
        <div className="space-y-8">
          {editable.length > 0 && (
            <section>
              <h2 className="mb-1 text-sm font-bold">
                Bisa Diedit <span className="text-[var(--color-text-muted)]">({editable.length})</span>
              </h2>
              <p className="mb-3 text-xs text-[var(--color-text-muted)]">
                Anda diberi akses untuk mengubah pengaturan ujian & kelola soal berikut.
              </p>
              <SharedExamsSection exams={editable} basePath="/teacher/exams" mode="edit" />
            </section>
          )}
          {rekap.length > 0 && (
            <section>
              <h2 className="mb-1 text-sm font-bold">
                Kelola Rekap <span className="text-[var(--color-text-muted)]">({rekap.length})</span>
              </h2>
              <p className="mb-3 text-xs text-[var(--color-text-muted)]">
                Lihat hasil, ekspor, monitor, dan nilai essay. Tidak bisa mengubah ujian.
              </p>
              <SharedExamsSection exams={rekap} basePath="/teacher/exams" mode="rekap" />
            </section>
          )}
        </div>
      )}
    </DashboardLayout>
  );
}
