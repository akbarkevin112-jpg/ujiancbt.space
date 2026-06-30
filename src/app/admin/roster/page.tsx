import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getActiveUser, isProfileActive } from "@/lib/auth";
import { getLimitsFor } from "@/lib/entitlements";
import { getRoster } from "@/app/actions/roster";
import DashboardLayout from "@/components/layout/dashboard-layout";
import PageHeader from "@/components/ui/page-header";
import RosterManager from "@/components/roster/RosterManager";

export const metadata: Metadata = {
  title: "Roster Peserta — Admin",
};

export default async function AdminRosterPage() {
  const session = await getActiveUser();
  if (!session) redirect("/login");
  if (!isProfileActive(session.profile)) redirect("/pending-approval");
  if (session.profile.role !== "admin" && session.profile.role !== "teacher_solo") redirect("/unauthorized");

  const roster = await getRoster();
  const limits = await getLimitsFor(session.profile.institution_id);

  return (
    <DashboardLayout role="admin" isSolo={session.profile.role === "teacher_solo"} userName={session.profile.full_name}>
      <div className="mb-6">
        <PageHeader
          eyebrow="Roster Peserta"
          title="Daftar Siswa per Kelas"
          description={"Standarkan nama siswa agar rekap nilai bebas dari salah ketik/duplikat. Ujian bisa di-set 'Dari roster' agar peserta wajib cocok dengan daftar ini."}
        />
      </div>

      <RosterManager initial={roster} locked={!limits.canRoster} />
    </DashboardLayout>
  );
}
