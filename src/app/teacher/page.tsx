import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getActiveUser, isProfileActive } from "@/lib/auth";
import { getDashboardSummary } from "@/app/actions/dashboard";
import DashboardLayout from "@/components/layout/dashboard-layout";
import OperationalDashboard from "@/components/dashboard/OperationalDashboard";

export const metadata: Metadata = {
  title: "Dashboard Guru — Portal Ujian CBT",
};

export default async function TeacherDashboardPage() {
  const session = await getActiveUser();

  if (!session) redirect("/login");
  if (!isProfileActive(session.profile)) redirect("/pending-approval");
  if (session.profile.role !== "teacher") redirect("/unauthorized");

  const summary = await getDashboardSummary();

  return (
    <DashboardLayout role="teacher" userName={session.profile.full_name}>
      <OperationalDashboard
        role="teacher"
        userName={session.profile.full_name}
        summary={summary}
      />
    </DashboardLayout>
  );
}
