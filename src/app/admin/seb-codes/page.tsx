import { Metadata } from "next";
import { redirect } from "next/navigation";
import { getActiveUser } from "@/lib/auth";
import DashboardLayout from "@/components/layout/dashboard-layout";
import SebCodesManager from "@/components/admin/SebCodesManager";

export const metadata: Metadata = {
  title: "Kelola Kode SEB — Portal Ujian CBT",
};

export default async function AdminSebCodesPage() {
  const session = await getActiveUser();

  if (!session) redirect("/login");
  if (session.profile.role !== "admin") redirect("/unauthorized");

  return (
    <DashboardLayout role="admin" userName={session.profile.full_name}>
      <SebCodesManager />
    </DashboardLayout>
  );
}
