import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getActiveUser } from "@/lib/auth";
import { getBankExams } from "@/app/actions/exam";
import DashboardLayout from "@/components/layout/dashboard-layout";
import PageHeader from "@/components/ui/page-header";
import ExamList from "@/components/exam/ExamList";

export const metadata: Metadata = {
  title: "Bank Soal - Admin",
};

export default async function AdminBankSoalPage() {
  const session = await getActiveUser();
  if (!session) redirect("/login");
  if (session.profile.role !== "admin" && session.profile.role !== "teacher_solo") redirect("/unauthorized");

  const bankExams = await getBankExams();

  return (
    <DashboardLayout role="admin" isSolo={session.profile.role === "teacher_solo"} userName={session.profile.full_name}>
      <div className="mb-6">
        <PageHeader
          eyebrow="Bank Soal"
          title="Bank Soal Terpusat"
          description="Kelola master bank soal. Bank soal yang dibuat di sini dapat diakses dan digunakan oleh seluruh guru."
        />
      </div>

      {/* Gunakan ulang komponen ExamList namun dengan basePath khusus agar jika diedit kembalinya ke sini */}
      <ExamList exams={bankExams} basePath="/admin/exams" variant="bank" />
    </DashboardLayout>
  );
}
