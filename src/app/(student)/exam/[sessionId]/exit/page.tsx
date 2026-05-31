import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { createServiceClient } from "@/lib/supabase/server";
import FloatingThemeToggle from "@/components/ui/floating-theme-toggle";

export const metadata: Metadata = {
  title: "Ujian Selesai",
  description: "Masukkan kode keluar dari pengawas ujian.",
};

export default async function ExamFinishPage({
  params,
  searchParams,
}: {
  params: Promise<{ sessionId: string }>;
  searchParams: Promise<{ error?: string }>;
}) {
  const { sessionId } = await params;
  const { error: exitError } = await searchParams;
  const supabase = createServiceClient();

  const { data: session } = await supabase
    .from("student_sessions")
    .select("id, nama, kelas, status, exam_id, score")
    .eq("id", sessionId)
    .single();

  if (!session) {
    redirect("/exam");
  }

  const validStatuses = ["submitted", "time_expired", "exit_verified"];
  if (!validStatuses.includes(session.status)) {
    redirect(`/exam/${sessionId}`);
  }

  const { data: exam } = await supabase
    .from("exams")
    .select("mapel, tipe_ujian")
    .eq("id", session.exam_id)
    .single();

  return (
    <main className="flex min-h-screen items-center justify-center bg-[var(--color-background)] p-4">
      <FloatingThemeToggle />
      <div className="w-full max-w-md overflow-hidden rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface-light)] text-center shadow-2xl">
        <div className="bg-emerald-600 p-8 text-white">
          <svg
            xmlns="http://www.w3.org/2000/svg"
            viewBox="0 0 24 24"
            fill="currentColor"
            className="mx-auto h-16 w-16"
          >
            <path
              fillRule="evenodd"
              d="M2.25 12c0-5.385 4.365-9.75 9.75-9.75s9.75 4.365 9.75 9.75-4.365 9.75-9.75 9.75S2.25 17.385 2.25 12zm13.36-1.814a.75.75 0 10-1.22-.872l-3.236 4.53L9.53 12.22a.75.75 0 00-1.06 1.06l2.25 2.25a.75.75 0 001.14-.094l3.75-5.25z"
              clipRule="evenodd"
            />
          </svg>
          <h1 className="mt-4 text-2xl font-bold">Ujian Selesai</h1>
          <p className="mt-1 text-sm text-emerald-200">{exam?.mapel ?? "Ujian"}</p>
        </div>
        <div className="p-8">
          <p className="text-sm text-[var(--color-text-muted)]">
            {session.status === "time_expired"
              ? "Waktu ujian telah habis. Jawaban Anda sudah otomatis disimpan."
              : "Jawaban Anda telah berhasil dikumpulkan."}
          </p>

          {session.score !== null && session.score !== undefined && exam?.tipe_ujian !== 'external' && (
            <div className="mt-4 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] p-4 text-center">
              <p className="text-xs font-semibold uppercase text-[var(--color-text-muted)]">Skor Anda</p>
              <p className={`mt-1 text-4xl font-bold ${
                session.score >= 75
                  ? "text-emerald-400"
                  : session.score >= 50
                    ? "text-amber-400"
                    : "text-red-400"
              }`}>
                {session.score}
              </p>
              <p className="text-xs text-[var(--color-text-muted)]">dari 100</p>
            </div>
          )}

          <div className="mt-6 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] p-4">
            <p className="text-xs font-semibold uppercase text-[var(--color-text-muted)]">
              Kode Keluar
            </p>
            <p className="mt-2 text-sm text-[var(--color-text-muted)]">
              Minta kode keluar dari pengawas ujian, lalu masukkan di bawah ini untuk keluar.
            </p>
            {exitError && (
              <div className="mt-3 rounded-lg border border-red-500/30 bg-red-500/10 px-3 py-2 text-sm text-red-400">
                {exitError}
              </div>
            )}
            <form action={`/exam/${sessionId}/verify-exit`} method="POST" className="mt-4 flex gap-2">
              <input
                name="exit_code"
                type="text"
                required
                placeholder="Masukkan kode keluar"
                className="flex-1 rounded-lg border border-[var(--color-border)] bg-[var(--color-surface-light)] px-4 py-2 font-mono font-bold uppercase text-[var(--color-text)] outline-none focus:border-[var(--color-primary-light)] focus:ring-1 focus:ring-[var(--color-primary-light)]"
              />
              <button
                type="submit"
                className="rounded-lg bg-[var(--color-primary)] px-4 py-2 text-sm font-bold text-white transition-colors hover:bg-[var(--color-primary-light)]"
              >
                Verifikasi
              </button>
            </form>
          </div>

          <div className="mt-6 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] p-4">
            <p className="text-xs font-semibold uppercase text-[var(--color-text-muted)]">
              Tutup Safe Exam Browser (SEB)
            </p>
            <p className="mt-2 text-sm text-[var(--color-text-muted)]">
              Jika Anda sedang menggunakan SEB, klik tombol di bawah dan masukkan Kode SEB dari pengawas untuk menutup aplikasi.
            </p>
            <div className="mt-4">
              <a
                href="/seb-quit"
                className="inline-flex w-full items-center justify-center rounded-lg bg-emerald-600 px-4 py-2 text-sm font-bold text-white transition-colors hover:bg-emerald-500"
              >
                Tutup SEB Sekarang
              </a>
            </div>
          </div>

          <div className="mt-6 text-xs text-[var(--color-text-muted)]">
            <p>Nama: <strong>{session.nama}</strong></p>
            <p>Kelas: <strong>{session.kelas}</strong></p>
          </div>
        </div>
      </div>
    </main>
  );
}
