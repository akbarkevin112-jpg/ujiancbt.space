import type { Metadata } from "next";
import ExamForm from "@/components/exam/ExamForm";

export const metadata: Metadata = {
  title: "Buat Ujian Baru - Admin",
};

export default function AdminCreateExamPage() {
  return (
    <main className="flex flex-1 flex-col p-6">
      <div className="mb-6">
        <h1 className="text-2xl font-bold">Ujian Baru</h1>
        <p className="text-sm text-[var(--color-text-muted)]">
          Isi form di bawah ini untuk menambahkan jadwal ujian.
        </p>
      </div>

      <div className="max-w-3xl">
        <ExamForm basePath="/admin/exams" />
      </div>
    </main>
  );
}
