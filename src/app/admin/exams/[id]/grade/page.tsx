import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getExamById } from "@/app/actions/exam";
import { getExamResults } from "@/app/actions/results";
import ExamNav from "@/components/exam/ExamNav";
import GradingList from "@/components/monitor/GradingList";

export const metadata: Metadata = {
  title: "Koreksi Essay - Admin",
};

export default async function AdminGradePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const exam = await getExamById(id);

  if (!exam || exam.tipe_ujian !== "internal") {
    notFound();
  }

  const result = await getExamResults(id);
  
  if (result.error || !result.data) {
    return (
      <main className="flex flex-1 flex-col p-6">
        <div className="rounded-xl border border-[var(--color-danger)]/30 bg-[var(--color-danger-bg)] px-6 py-4 text-sm text-[var(--color-danger-fg)]">
          Gagal memuat data hasil ujian.
        </div>
      </main>
    );
  }

  // Ambil hanya hasil yang punya pending essay
  const pendingResults = result.data.results.filter(r => r.has_pending_essay);

  return (
    <main className="flex flex-1 flex-col p-6">
      <ExamNav examId={id} basePath="/admin/exams" isInternal={true} exam={exam} pendingGrading={pendingResults.length} />
      
      <p className="mb-4 text-[15px] text-[var(--color-text-muted)]">
        {pendingResults.length > 0
          ? `${pendingResults.length} siswa menunggu koreksi essay. Nilai mereka masih sementara sampai dikoreksi.`
          : "Semua jawaban essay sudah dinilai."}
      </p>

      <GradingList examId={id} results={pendingResults} />
    </main>
  );
}
