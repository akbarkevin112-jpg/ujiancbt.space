import { Metadata } from "next";
import { redirect } from "next/navigation";
import { getActiveUser } from "@/lib/auth";
import DashboardLayout from "@/components/layout/dashboard-layout";
import PageHeader from "@/components/ui/page-header";
import AccountSettings from "@/components/account/AccountSettings";
import { getMyAccount } from "@/app/actions/account";

export const metadata: Metadata = {
  title: "Akun Saya — Ujian CBT",
};

export default async function AdminAccountPage() {
  const session = await getActiveUser();

  if (!session) redirect("/login");
  if (session.profile.role !== "admin" && session.profile.role !== "teacher_solo") redirect("/unauthorized");

  const account = await getMyAccount();
  if (!account) redirect("/login");

  return (
    <DashboardLayout role="admin" isSolo={session.profile.role === "teacher_solo"} userName={session.profile.full_name}>
      <div className="space-y-6">
        <PageHeader eyebrow="Akun" title="Akun Saya" description="Kelola profil dan password akun Anda." />
        <AccountSettings account={account} />
      </div>
    </DashboardLayout>
  );
}
