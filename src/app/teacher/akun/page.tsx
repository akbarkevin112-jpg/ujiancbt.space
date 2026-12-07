import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getActiveUser, isProfileActive } from "@/lib/auth";
import AccountPage from "@/components/account/AccountPage";

export const metadata: Metadata = { title: "Akun Saya — Ujian CBT" };

export default async function TeacherAccountPage() {
  const session = await getActiveUser();
  if (!session) redirect("/login");
  if (!isProfileActive(session.profile)) redirect("/pending-approval");
  if (session.profile.role !== "teacher") redirect("/unauthorized");

  return <AccountPage session={session} role="teacher" />;
}
