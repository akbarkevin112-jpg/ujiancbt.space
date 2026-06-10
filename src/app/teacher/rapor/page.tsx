import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getActiveUser, isProfileActive } from "@/lib/auth";
import { getLimitsFor } from "@/lib/entitlements";
import { getRaporSchoolProfile, getRaporStudents } from "@/app/actions/rapor";
import { DEFAULT_SEMESTER } from "@/lib/rapor/constants";
import DashboardLayout from "@/components/layout/dashboard-layout";
import PageHeader from "@/components/ui/page-header";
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
      <div className="mb-6">
        <PageHeader
          eyebrow="Rapor"
          title="Panel Rapor"
          description={"Lengkapi identitas siswa & isi rapor, lalu cetak Rapor Akademik dan Rapor Keasramaan per siswa atau sekaligus per kelas."}
        />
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
