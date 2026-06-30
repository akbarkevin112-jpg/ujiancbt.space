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
  title: "Rapor — Admin",
};

export default async function AdminRaporPage({
  searchParams,
}: {
  searchParams: Promise<{ kelas?: string; semester?: string }>;
}) {
  const session = await getActiveUser();
  if (!session) redirect("/login");
  if (!isProfileActive(session.profile)) redirect("/pending-approval");
  if (session.profile.role !== "admin" && session.profile.role !== "teacher_solo") redirect("/unauthorized");

  const sp = await searchParams;
  const kelas = sp.kelas ?? "";
  const semester = sp.semester ?? DEFAULT_SEMESTER;

  const [school, studentsRes, limits] = await Promise.all([
    getRaporSchoolProfile(),
    getRaporStudents(kelas, semester),
    getLimitsFor(session.profile.institution_id),
  ]);

  return (
    <DashboardLayout role="admin" isSolo={session.profile.role === "teacher_solo"} userName={session.profile.full_name}>
      <div className="mb-6">
        <PageHeader
          eyebrow="Rapor"
          title="Panel Rapor"
          description={"Kelola identitas siswa & sekolah, lalu cetak Rapor Akademik dan Rapor Keasramaan per siswa atau sekaligus per kelas."}
        />
      </div>

      <RaporManager
        role="admin"
        basePath="/admin/rapor"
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
