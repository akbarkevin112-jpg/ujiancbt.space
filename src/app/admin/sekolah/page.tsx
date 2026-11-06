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
      <div className="space-y-6">
        <PageHeader
          eyebrow="Sekolah"
          title="Profil Sekolah"
          description="Atur identitas sekolah yang tampil di aplikasi."
          icon={
            <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20" fill="currentColor" className="h-6 w-6">
              <path d="M10 2 2 6v2h16V6l-8-4ZM4 9.5v6H3v1.5h14V15.5h-1v-6h-2v6h-2v-6H8v6H6v-6H4Z" />
            </svg>
          }
        />
        {error || !data ? <ErrorState message={error ?? "Gagal memuat profil sekolah."} /> : <SchoolProfileManager profile={data} />}
      </div>
    </DashboardLayout>
  );
}
