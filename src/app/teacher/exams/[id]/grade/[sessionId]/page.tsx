import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { getActiveUser } from "@/lib/auth";
import { teacherHasEditGrant } from "@/lib/exam-access";
import { getExamById } from "@/app/actions/exam";
import { getExamResults } from "@/app/actions/results";
import { getQuestionsByExam } from "@/app/actions/question";
import { createServiceClient } from "@/lib/supabase/server";
import DashboardLayout from "@/components/layout/dashboard-layout";
import ExamNav from "@/components/exam/ExamNav";
import GradeQueue, { buildGradeQueue } from "@/components/monitor/GradeQueue";
import StudentGradeDetail from "@/components/monitor/StudentGradeDetail";

export const metadata: Metadata = {
  title: "Koreksi jawaban — Guru",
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
  // Nomor soal sesuai urutan di ujian (bukan urutan essay saja).
  const questionNumbers = Object.fromEntries(questions.map((q, i) => [q.id, i + 1]));
  const canManage =
    exam.created_by === session.user.id || (await teacherHasEditGrant(exam.id, session.user.id));

  if (essayQuestions.length === 0) {
    return (
      <DashboardLayout role="teacher" userName={session.profile.full_name}>
        <ExamNav examId={id} basePath="/teacher/exams" isInternal canManage={canManage} exam={exam} />
        <p className="rounded-[var(--radius-xl)] border border-[var(--color-border)] bg-[var(--color-surface)] px-6 py-10 text-center text-[15px] text-[var(--color-text-muted)]">
          Ujian ini tidak memiliki soal essay.
        </p>
      </DashboardLayout>
    );
  }

  // Sekaligus memastikan akses (getExamResults menolak yang tidak berhak).
  const resultData = await getExamResults(id);
  const allResults = resultData.data?.results ?? [];
  const studentResult = allResults.find((r) => r.session_id === sessionId);
  if (!studentResult) {
    notFound();
  }

  const { pending, done } = buildGradeQueue(allResults);
  // Navigasi sebelum/berikutnya di dalam kelompok yang sama (menunggu atau sudah dinilai).
  const group = pending.some((s) => s.session_id === sessionId) ? pending : done;
  const idx = group.findIndex((s) => s.session_id === sessionId);
  const prev = idx > 0 ? group[idx - 1] : null;
  const next = idx >= 0 && idx < group.length - 1 ? group[idx + 1] : null;
  const gradeHref = `/teacher/exams/${id}/grade`;

  const serviceClient = createServiceClient();
  const { data: essayAnswers } = await serviceClient
    .from("student_answers")
    .select("question_id, jawaban_teks, nilai_diperoleh")
    .eq("session_id", sessionId)
    .in(
      "question_id",
      essayQuestions.map((q) => q.id)
    );

  return (
    <DashboardLayout role="teacher" userName={session.profile.full_name}>
      <ExamNav examId={id} basePath="/teacher/exams" isInternal canManage={canManage} exam={exam} pendingGrading={pending.length} />
      <div className="grid items-start gap-5 lg:grid-cols-[300px_minmax(0,1fr)]">
        <GradeQueue baseHref={gradeHref} pending={pending} done={done} currentId={sessionId} />
        <StudentGradeDetail
          key={sessionId}
          examId={id}
          sessionId={sessionId}
          basePath="/teacher/exams"
          questions={essayQuestions}
          answers={essayAnswers || []}
          questionNumbers={questionNumbers}
          student={{ nama: studentResult.nama, kelas: studentResult.kelas, score: studentResult.score }}
          prevHref={prev ? `${gradeHref}/${prev.session_id}` : null}
          next={next ? { href: `${gradeHref}/${next.session_id}`, nama: next.nama } : null}
        />
      </div>
    </DashboardLayout>
  );
}
