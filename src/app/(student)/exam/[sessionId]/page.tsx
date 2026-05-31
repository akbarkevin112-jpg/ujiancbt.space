import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getExamPayload } from "./actions";
import ExamShell from "@/components/student/ExamShell";

export const metadata: Metadata = {
  title: "Ujian CBT",
  description: "Halaman pengerjaan ujian berbasis komputer.",
};

export default async function ExamSessionPage({
  params,
}: {
  params: Promise<{ sessionId: string }>;
}) {
  const { sessionId } = await params;

  const result = await getExamPayload(sessionId);

  if (result.error) {
    // Jika ujian sudah selesai, arahkan ke halaman finish
    if (result.error === "Ujian ini sudah diselesaikan") {
      redirect(`/exam/${sessionId}/exit`);
    }
    // Untuk error lain, kembali ke login
    redirect(`/exam?error=${encodeURIComponent(result.error)}`);
  }

  if (!result.data) {
    redirect("/exam");
  }

  return <ExamShell payload={result.data} />;
}
