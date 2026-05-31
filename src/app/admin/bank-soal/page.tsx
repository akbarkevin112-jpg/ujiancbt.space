import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getActiveUser } from "@/lib/auth";
import { getBankExams } from "@/app/actions/exam";
import DashboardLayout from "@/components/layout/dashboard-layout";
import ExamList from "@/components/exam/ExamList";

export const metadata: Metadata = {
  title: "Bank Soal - Admin",
};

export default async function AdminBankSoalPage() {
  const session = await getActiveUser();
  if (!session) redirect("/login");
  if (session.profile.role !== "admin") redirect("/unauthorized");

  const bankExams = await getBankExams();

  return (
    <DashboardLayout role="admin" userName={session.profile.full_name}>
      <div className="mb-6">
        <h1 className="text-2xl font-bold">Bank Soal Terpusat</h1>
        <p className="mt-1 text-sm text-[var(--color-text-muted)]">
          Kelola master bank soal. Bank soal yang dibuat di sini dapat diakses dan digunakan oleh seluruh guru.
        </p>
      </div>

      {/* Gunakan ulang komponen ExamList namun dengan basePath khusus agar jika diedit kembalinya ke sini */}
      <ExamList exams={bankExams} basePath="/admin/exams" />
    </DashboardLayout>
  );
}
