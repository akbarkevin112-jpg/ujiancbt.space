import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { getActiveUser } from "@/lib/auth";
import { teacherHasEditGrant } from "@/lib/exam-access";
import { getExamById } from "@/app/actions/exam";
import { getExamResults } from "@/app/actions/results";
import { getQuestionsByExam } from "@/app/actions/question";
import { createServiceClient } from "@/lib/supabase/server";
import ExamNav from "@/components/exam/ExamNav";
import StudentGradeDetail from "@/components/monitor/StudentGradeDetail";

export const metadata: Metadata = {
  title: "Koreksi Jawaban - Guru",
};

export default async function TeacherGradeStudentPage({
  params,
}: {
  params: Promise<{ id: string; sessionId: string }>;
}) {
  const { id, sessionId } = await params;
  const session = await getActiveUser();
  if (!session) redirect("/login");
  if (session.profile.role !== "teacher") redirect("/unauthorized");

  const exam = await getExamById(id);
  if (!exam || exam.tipe_ujian !== "internal") {
    notFound();
  }

  const questions = await getQuestionsByExam(id);
  const essayQuestions = questions.filter((q) => q.jenis_soal === "essay");

  const canManage =
    exam.created_by === session.user.id || (await teacherHasEditGrant(exam.id, session.user.id));

  if (essayQuestions.length === 0) {
    return (
      <main className="flex flex-1 flex-col p-6">
        <ExamNav examId={id} basePath="/teacher/exams" isInternal={true} canManage={canManage} />
        <div className="mt-6 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface-light)] p-8 text-center text-sm text-[var(--color-text-muted)]">
          Ujian ini tidak memiliki soal essay.
        </div>
      </main>
    );
  }

  // Pastikan akses (getExamResults menolak guru tanpa grant/kepemilikan).
  const resultData = await getExamResults(id);
  const studentResult = resultData.data?.results.find((r) => r.session_id === sessionId);
  if (!studentResult) {
    notFound();
  }

  const serviceClient = createServiceClient();
  const { data: essayAnswers } = await serviceClient
    .from("student_answers")
    .select("*")
    .eq("session_id", sessionId)
    .in(
      "question_id",
      essayQuestions.map((q) => q.id)
    );

  return (
    <main className="flex flex-1 flex-col p-6">
      <ExamNav examId={id} basePath="/teacher/exams" isInternal={true} canManage={canManage} />

      <div className="mb-6 mt-4 flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold">Koreksi Jawaban: {studentResult.nama}</h1>
          <p className="text-sm text-[var(--color-text-muted)]">
            Kelas: {studentResult.kelas} &bull; Ujian: {exam.mapel}
          </p>
        </div>
      </div>

      <StudentGradeDetail
        examId={id}
        sessionId={sessionId}
        questions={essayQuestions}
        answers={essayAnswers || []}
      />
    </main>
  );
}
