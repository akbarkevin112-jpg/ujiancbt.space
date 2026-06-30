import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { getExamById } from "@/app/actions/exam";
import ExamNav from "@/components/exam/ExamNav";
import DashboardLayout from "@/components/layout/dashboard-layout";
import QuestionForm from "@/components/question/QuestionForm";
import { getActiveUser, isProfileActive } from "@/lib/auth";

export const metadata: Metadata = {
  title: "Buat Soal - Admin",
};

export default async function AdminCreateQuestionPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const session = await getActiveUser();
  if (!session) redirect("/login");
  if (!isProfileActive(session.profile)) redirect("/pending-approval");
  if (session.profile.role !== "admin" && session.profile.role !== "teacher_solo") redirect("/unauthorized");

  const exam = await getExamById(id);

  if (!exam || exam.tipe_ujian !== "internal") {
    notFound();
  }

  return (
    <DashboardLayout role="admin" isSolo={session.profile.role === "teacher_solo"} userName={session.profile.full_name}>
      <ExamNav examId={id} basePath="/admin/exams" isInternal={exam.tipe_ujian === "internal"} />
      <div className="mb-6">
        <p className="text-xs font-semibold uppercase tracking-wider text-[var(--color-primary-light)]">
          Workspace Soal
        </p>
        <h1 className="mt-1 text-2xl font-bold">Buat Soal Baru</h1>
        <p className="mt-1 max-w-3xl text-sm leading-6 text-[var(--color-text-muted)]">
          Tambah soal untuk {exam.mapel}. Pilih tipe soal, isi kunci, lalu cek ringkasan sebelum disimpan.
        </p>
      </div>

      <QuestionForm
        examId={id}
        basePath={`/admin/exams/${id}`}
        examAllowedExtensions={exam.allowed_extensions || []}
      />
    </DashboardLayout>
  );
}
