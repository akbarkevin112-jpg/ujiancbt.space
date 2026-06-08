import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getExamPayload } from "./actions";
import ExamShell from "@/components/student/ExamShell";
import { RELOAD_PARAM } from "@/lib/exam-reload";

export const metadata: Metadata = {
  title: "Ujian CBT",
  description: "Halaman pengerjaan ujian berbasis komputer.",
};

export default async function ExamSessionPage({
  params,
  searchParams,
}: {
  params: Promise<{ sessionId: string }>;
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
  const { sessionId } = await params;
  const sp = await searchParams;
  // Penanda reload yang disengaja siswa (tombol "Muat ulang") → bukan pelanggaran.
  const intentionalReload = sp?.[RELOAD_PARAM] === "1";

  const result = await getExamPayload(sessionId, { intentionalReload });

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
