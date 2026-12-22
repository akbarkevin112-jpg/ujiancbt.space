import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getActiveUser, isProfileActive } from "@/lib/auth";
import { getSchoolProfile } from "@/app/actions/school";
import DashboardLayout from "@/components/layout/dashboard-layout";
import PageHeader from "@/components/ui/page-header";
import ErrorState from "@/components/ui/error-state";
import SchoolProfileManager from "@/components/admin/SchoolProfileManager";

export const metadata: Metadata = { title: "Profil Sekolah — Ujian CBT" };

export default async function SchoolProfilePage() {
  const session = await getActiveUser();
  if (!session) redirect("/login");
  if (!isProfileActive(session.profile)) redirect("/pending-approval");
  if (session.profile.role !== "admin") redirect("/unauthorized");

  const { data, error } = await getSchoolProfile();

  return (
    <DashboardLayout role="admin" userName={session.profile.full_name}>
      <div className="space-y-5">
        <PageHeader
          title="Profil sekolah"
          description="Nama dan logo sekolah tampil di menu aplikasi dan di layar ujian siswa."
        />
        {error || !data ? <ErrorState message={error ?? "Gagal memuat profil sekolah."} /> : <SchoolProfileManager profile={data} />}
      </div>
    </DashboardLayout>
  );
}
