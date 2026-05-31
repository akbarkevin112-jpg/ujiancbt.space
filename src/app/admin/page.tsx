import Link from "next/link";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getActiveUser } from "@/lib/auth";
import DashboardLayout from "@/components/layout/dashboard-layout";
// eslint-disable-next-line @typescript-eslint/no-unused-vars
import { Card, StatCard } from "@/components/ui/card";
import Button from "@/components/ui/button";

export const metadata: Metadata = {
  title: "Dashboard Admin — Portal Ujian CBT",
};

export default async function AdminDashboardPage() {
  const session = await getActiveUser();

  if (!session) redirect("/login");
  if (session.profile.role !== "admin") redirect("/unauthorized");

  return (
    <DashboardLayout role="admin" userName={session.profile.full_name}>
      <div className="mb-6">
        <h1 className="text-2xl font-bold">Dashboard</h1>
        <p className="mt-1 text-sm text-[var(--color-text-muted)]">
          Selamat datang, {session.profile.full_name}
        </p>
      </div>

      <Card padding="lg" className="mb-8">
        <h2 className="text-lg font-semibold">Portal Ujian CBT</h2>
        <p className="mt-2 text-sm text-[var(--color-text-muted)]">
          Kelola ujian sekolah, pantau siswa secara realtime, dan ekspor hasil dari sini.
        </p>
        <div className="mt-5">
          <Link href="/admin/exams">
            <Button>Kelola Ujian &rarr;</Button>
          </Link>
        </div>
      </Card>
    </DashboardLayout>
  );
}
