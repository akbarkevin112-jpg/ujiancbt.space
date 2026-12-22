import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getActiveUser, isProfileActive } from "@/lib/auth";
import { getLimitsFor } from "@/lib/entitlements";
import { getRoster } from "@/app/actions/roster";
import DashboardLayout from "@/components/layout/dashboard-layout";
import PageHeader from "@/components/ui/page-header";
import RosterManager from "@/components/roster/RosterManager";

export const metadata: Metadata = {
  title: "Roster Peserta — Guru",
};

export default async function TeacherRosterPage() {
  const session = await getActiveUser();
  if (!session) redirect("/login");
  if (!isProfileActive(session.profile)) redirect("/pending-approval");
  if (session.profile.role !== "teacher") redirect("/unauthorized");

  const roster = await getRoster();
  const limits = await getLimitsFor(session.profile.institution_id);

  return (
    <DashboardLayout role="teacher" userName={session.profile.full_name}>
      <div className="mb-6">
        <PageHeader
          eyebrow="Roster Peserta"
          title="Roster siswa"
          description="Daftar siswa per kelas. Dengan roster, siswa memilih namanya sendiri saat masuk ujian, jadi rekap nilai bebas salah ketik."
        />
      </div>

      <RosterManager initial={roster} locked={!limits.canRoster} />
    </DashboardLayout>
  );
}
