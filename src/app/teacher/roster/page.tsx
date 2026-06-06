import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getActiveUser, isProfileActive } from "@/lib/auth";
import { getLimitsFor } from "@/lib/entitlements";
import { getRoster } from "@/app/actions/roster";
import DashboardLayout from "@/components/layout/dashboard-layout";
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
      <div className="mb-6 flex flex-col gap-2">
        <p className="text-xs font-semibold uppercase tracking-wider text-[var(--color-primary-light)]">
          Roster Peserta
        </p>
        <h1 className="text-2xl font-bold">Daftar Siswa per Kelas</h1>
        <p className="max-w-3xl text-sm leading-6 text-[var(--color-text-muted)]">
          Standarkan nama siswa agar rekap nilai bebas dari salah ketik/duplikat. Ujian bisa
          di-set &quot;Dari roster&quot; agar peserta wajib cocok dengan daftar ini.
        </p>
      </div>

      <RosterManager initial={roster} locked={!limits.canRoster} />
    </DashboardLayout>
  );
}
