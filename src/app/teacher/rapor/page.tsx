import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getActiveUser, isProfileActive } from "@/lib/auth";
import { getLimitsFor } from "@/lib/entitlements";
import { getRaporSchoolProfile, getRaporStudents } from "@/app/actions/rapor";
import { DEFAULT_SEMESTER } from "@/lib/rapor/constants";
import DashboardLayout from "@/components/layout/dashboard-layout";
import RaporManager from "@/components/rapor/RaporManager";

export const metadata: Metadata = {
  title: "Rapor — Guru",
};

export default async function TeacherRaporPage({
  searchParams,
}: {
  searchParams: Promise<{ kelas?: string; semester?: string }>;
}) {
  const session = await getActiveUser();
  if (!session) redirect("/login");
  if (!isProfileActive(session.profile)) redirect("/pending-approval");
  if (session.profile.role !== "teacher") redirect("/unauthorized");

  const sp = await searchParams;
  const kelas = sp.kelas ?? "";
  const semester = sp.semester ?? DEFAULT_SEMESTER;

  const [school, studentsRes, limits] = await Promise.all([
    getRaporSchoolProfile(),
    getRaporStudents(kelas, semester),
    getLimitsFor(session.profile.institution_id),
  ]);

  return (
    <DashboardLayout role="teacher" userName={session.profile.full_name}>
      <div className="mb-6 flex flex-col gap-2">
        <p className="text-xs font-semibold uppercase tracking-wider text-[var(--color-primary-light)]">
          Rapor
        </p>
        <h1 className="text-2xl font-bold">Panel Rapor</h1>
        <p className="max-w-3xl text-sm leading-6 text-[var(--color-text-muted)]">
          Lengkapi identitas siswa &amp; isi rapor, lalu cetak Rapor Akademik dan
          Rapor Keasramaan per siswa atau sekaligus per kelas.
        </p>
      </div>

      <RaporManager
        role="teacher"
        basePath="/teacher/rapor"
        schoolName={school.schoolName}
        schoolProfile={school.profile}
        schoolSupported={school.supported}
        rosterSupported={studentsRes.supported}
        classes={studentsRes.classes}
        students={studentsRes.students}
        selectedKelas={kelas}
        selectedSemester={semester}
        canManage={limits.canRoster}
        canExport={limits.canExportDocs}
      />
    </DashboardLayout>
  );
}
