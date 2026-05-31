import Link from "next/link";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getActiveUser } from "@/lib/auth";
import DashboardLayout from "@/components/layout/dashboard-layout";
import { Card } from "@/components/ui/card";
import Button from "@/components/ui/button";

export const metadata: Metadata = {
  title: "Dashboard Guru — Portal Ujian CBT",
};

export default async function TeacherDashboardPage() {
  const session = await getActiveUser();

  if (!session) redirect("/login");
  if (session.profile.role !== "teacher") redirect("/unauthorized");

  return (
    <DashboardLayout role="teacher" userName={session.profile.full_name}>
      <div className="mb-6">
        <h1 className="text-2xl font-bold">Dashboard</h1>
        <p className="mt-1 text-sm text-[var(--color-text-muted)]">
          Selamat datang, {session.profile.full_name}
        </p>
      </div>

      <Card padding="lg" className="mb-8">
        <h2 className="text-lg font-semibold">Kelola Ujian Anda</h2>
        <p className="mt-2 text-sm text-[var(--color-text-muted)]">
          Buat ujian, kelola soal, pantau siswa, dan ekspor hasil dari sini.
        </p>
        <div className="mt-5">
          <Link href="/teacher/exams">
            <Button>Kelola Ujian Saya &rarr;</Button>
          </Link>
        </div>
      </Card>
    </DashboardLayout>
  );
}
