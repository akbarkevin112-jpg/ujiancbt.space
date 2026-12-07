import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getActiveUser, isProfileActive } from "@/lib/auth";
import AccountPage from "@/components/account/AccountPage";

export const metadata: Metadata = { title: "Akun Saya — Ujian CBT" };

export default async function AdminAccountPage() {
  const session = await getActiveUser();
  if (!session) redirect("/login");
  if (!isProfileActive(session.profile)) redirect("/pending-approval");
  if (session.profile.role !== "admin" && session.profile.role !== "teacher_solo") redirect("/unauthorized");

  return <AccountPage session={session} role="admin" />;
}
