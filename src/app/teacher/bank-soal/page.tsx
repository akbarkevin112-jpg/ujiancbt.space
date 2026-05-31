import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getActiveUser } from "@/lib/auth";
import { getBankExams } from "@/app/actions/exam";
import DashboardLayout from "@/components/layout/dashboard-layout";
import BankSoalList from "@/components/exam/BankSoalList";

export const metadata: Metadata = {
  title: "Bank Soal - Guru",
};

export default async function TeacherBankSoalPage() {
  const session = await getActiveUser();
  if (!session) redirect("/login");
  if (session.profile.role !== "teacher") redirect("/unauthorized");

  const bankExams = await getBankExams();

  return (
    <DashboardLayout role="teacher" userName={session.profile.full_name}>
      <div className="mb-6">
        <h1 className="text-2xl font-bold">Bank Soal Terpusat</h1>
        <p className="mt-1 text-sm text-[var(--color-text-muted)]">
          Cari bank soal yang tersedia, pratinjau isinya, dan gunakan untuk membuat ujian kelas Anda secara instan.
        </p>
      </div>

      <BankSoalList initialExams={bankExams} />
    </DashboardLayout>
  );
}
