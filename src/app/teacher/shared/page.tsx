import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getActiveUser } from "@/lib/auth";
import { getSharedExams } from "@/app/actions/exam-access";
import DashboardLayout from "@/components/layout/dashboard-layout";
import SharedExamsSection from "@/components/exam/SharedExamsSection";
import PageHeader from "@/components/ui/page-header";
import EmptyState from "@/components/ui/empty-state";
import Link from "next/link";

export const metadata: Metadata = {
  title: "Ujian Dibagikan — Guru",
};

export default async function TeacherSharedExamsPage() {
  const session = await getActiveUser();
  if (!session) redirect("/login");
  if (session.profile.role !== "teacher") redirect("/unauthorized");

  const { editable, rekap, owners } = await getSharedExams();
  const total = editable.length + rekap.length;

  return (
    <DashboardLayout role="teacher" userName={session.profile.full_name}>
      <div className="space-y-5">
        <PageHeader
          title="Dibagikan ke saya"
          description="Ujian milik guru lain yang dibagikan ke Anda. Akses edit membuka pengaturan dan soal. Akses rekap membuka hasil dan nilai."
        />

        {total === 0 ? (
          <EmptyState
            title="Belum ada ujian dibagikan"
            description="Saat admin atau guru lain membagikan akses ujian ke Anda, ujiannya muncul di sini."
          />
        ) : (
          <SharedExamsSection editable={editable} rekap={rekap} owners={owners} basePath="/teacher/exams" />
        )}

        <section className="rounded-[var(--radius-lg)] border border-[var(--color-border-light)] bg-[var(--color-surface)] p-5 sm:p-6">
          <h2 className="text-lg font-semibold">Membagikan ujian Anda</h2>
          <p className="mt-1.5 max-w-3xl text-[15px] text-[var(--color-text-muted)]">
            Dari{" "}
            <Link href="/teacher/exams" className="font-medium text-[var(--color-text)] hover:underline">
              Ujian saya
            </Link>
            , buka menu titik tiga pada ujian, lalu pilih <span className="text-[var(--color-text)]">Atur akses rekap</span> atau{" "}
            <span className="text-[var(--color-text)]">Atur akses edit</span>. Misalnya, beri wali kelas akses rekap supaya bisa
            mengunduh nilai kelasnya sendiri.
          </p>
        </section>
      </div>
    </DashboardLayout>
  );
}
