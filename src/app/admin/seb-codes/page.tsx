import { Metadata } from "next";
import { redirect } from "next/navigation";
import { getActiveUser } from "@/lib/auth";
import DashboardLayout from "@/components/layout/dashboard-layout";
import SebCodesManager from "@/components/admin/SebCodesManager";

export const metadata: Metadata = {
  title: "Kelola Kode SEB — Ujian CBT",
};

export default async function AdminSebCodesPage() {
  const session = await getActiveUser();

  if (!session) redirect("/login");
  if (session.profile.role !== "admin" && session.profile.role !== "teacher_solo") redirect("/unauthorized");

  return (
    <DashboardLayout role="admin" isSolo={session.profile.role === "teacher_solo"} userName={session.profile.full_name}>
      <SebCodesManager />
    </DashboardLayout>
  );
}
