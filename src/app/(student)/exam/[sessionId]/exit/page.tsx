import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { createServiceClient } from "@/lib/supabase/server";
import FloatingThemeToggle from "@/components/ui/floating-theme-toggle";
import SebEmergencyExit from "@/components/student/SebEmergencyExit";
import WaitingMiniGame from "@/components/student/WaitingMiniGame";
import RetakeOffer from "@/components/student/RetakeOffer";
import RefreshButton from "@/app/(student)/exam/refresh-button";
import { isRetakeActive, retakeReasonMessage } from "@/lib/retake";
import { getSessionRetakeStatus } from "@/lib/services/retake-service";

/**
 * Fallback saat data sesi gagal dibaca SESAAT (cold start / jaringan putar-balik
 * setelah submit). PENTING: jangan redirect ke /exam (login) — siswa yang sudah
 * mengumpulkan harus TETAP di halaman selesai. Cukup tawarkan muat ulang & jalur
 * keluar SEB.
 */
function ExitFallback({ sessionId }: { sessionId: string }) {
  return (
    <main className="flex min-h-screen items-center justify-center bg-[var(--color-background)] p-4">
      <FloatingThemeToggle />
      <SebEmergencyExit sessionId={sessionId} />
      <div className="w-full max-w-md rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface-light)] p-8 text-center shadow-2xl">
        <h1 className="text-xl font-bold text-[var(--color-text)]">Ujian Selesai</h1>
        <p className="mt-2 text-sm text-[var(--color-text-muted)]">
          Jawaban Anda sudah dikumpulkan. Koneksi sempat terganggu saat memuat halaman ini —
          tetap di sini, lalu muat ulang setelah internet stabil.
        </p>
        <div className="mt-4">
          <a
            href={`/seb-quit?sessionId=${sessionId}`}
            className="inline-flex w-full items-center justify-center rounded-lg bg-emerald-600 px-4 py-2 text-sm font-bold text-white transition-colors hover:bg-emerald-500"
          >
            Tutup SEB (masukkan kode keluar)
          </a>
        </div>
        <RefreshButton />
      </div>
    </main>
  );
}

export const metadata: Metadata = {
  title: "Ujian Selesai",
  description: "Halaman selesai ujian dan alur keluar Safe Exam Browser.",
};

export default async function ExamFinishPage({
  params,
}: {
  params: Promise<{ sessionId: string }>;
}) {
  const { sessionId } = await params;
  const supabase = createServiceClient();

  // Toleran error transient: JANGAN bounce siswa yang sudah submit ke /exam (login)
  // hanya karena query sesi gagal sesaat (mis. Supabase cold-start / koneksi baru
  // pulih). maybeSingle → 0 baris = data null + error null; gagal = error terisi.
  // select * agar kolom percobaan ulang ikut bila sudah dimigrasi.
  const fetchSession = () =>
    supabase
      .from("student_sessions")
      .select("*")
      .eq("id", sessionId)
      .maybeSingle();

  let { data: session, error } = await fetchSession();
  if (error) {
    await new Promise((r) => setTimeout(r, 400));
    ({ data: session, error } = await fetchSession());
  }

  // Masih error setelah retry → tampilkan layar selesai minimal (TETAP di sini).
  if (error) {
    return <ExitFallback sessionId={sessionId} />;
  }
  // Benar-benar tidak ada sesi (bukan error) → kembali ke login.
  if (!session) {
    redirect("/exam");
  }

  const validStatuses = ["submitted", "time_expired", "exit_verified"];
  if (!validStatuses.includes(session.status)) {
    redirect(`/exam/${sessionId}`);
  }
  // Sedang mengerjakan percobaan ulang → kembali ke halaman ujian.
  if (isRetakeActive(session)) {
    redirect(`/exam/${sessionId}`);
  }

  const { data: exam } = await supabase
    .from("exams")
    .select("*")
    .eq("id", session.exam_id)
    .single();

  // Pengulangan ujian (null bila fitur belum dimigrasi → tidak tampil apa-apa).
  const retakeStatus = await getSessionRetakeStatus(supabase, session);
  const retake = retakeStatus?.eligibility ?? null;
  const attemptCount = Number(session.percobaan_ke) || 1;
  const retakeNote =
    retake && retakeStatus?.settings.ulang_aktif && retake.reason !== "passed"
      ? retakeReasonMessage(retake.reason, retake.threshold)
      : null;

  return (
    <main className="flex min-h-screen items-center justify-center bg-[var(--color-background)] p-4">
      <FloatingThemeToggle />
      <SebEmergencyExit sessionId={sessionId} />
      <div className="w-full max-w-md space-y-4">
        <div className="overflow-hidden rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface-light)] text-center shadow-2xl">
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

          {/* Guru bisa menyembunyikan skor per ujian (tampilkan_skor=false). Kolom belum
              dimigrasi / undefined → tetap tampil (perilaku lama). */}
          {exam?.tipe_ujian !== "external" && exam?.tampilkan_skor === false && (
            <p className="mt-4 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] p-4 text-sm text-[var(--color-text-muted)]">
              Nilai akan diumumkan oleh guru.
            </p>
          )}

          {session.score !== null && session.score !== undefined && exam?.tipe_ujian !== "external" && exam?.tampilkan_skor !== false && (
            <div className="mt-4 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] p-4 text-center">
              <p className="text-xs font-semibold uppercase text-[var(--color-text-muted)]">Skor Anda</p>
              <p className={`mt-1 font-display text-4xl font-bold ${
                session.score >= 75
                  ? "text-[var(--color-success-fg)]"
                  : session.score >= 50
                    ? "text-[var(--color-warning-fg)]"
                    : "text-[var(--color-danger-fg)]"
              }`}>
                {session.score}
              </p>
              <p className="text-xs text-[var(--color-text-muted)]">
                dari 100{attemptCount > 1 && ` · nilai tertinggi dari ${attemptCount} percobaan`}
              </p>
            </div>
          )}

          {retake?.eligible && (
            <RetakeOffer
              sessionId={sessionId}
              threshold={retake.threshold}
              retakesLeft={retake.retakesLeft}
              maxRetakes={retake.maxRetakes}
            />
          )}
          {!retake?.eligible && retakeNote && (
            <p className="mt-4 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] p-3 text-xs text-[var(--color-text-muted)]">
              {retakeNote}
            </p>
          )}

          <div className="mt-6 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] p-4">
            <p className="text-xs font-semibold uppercase text-[var(--color-text-muted)]">
              Tutup Safe Exam Browser (SEB)
            </p>
            <p className="mt-2 text-sm text-[var(--color-text-muted)]">
              Jika Anda sedang menggunakan SEB, klik tombol di bawah dan masukkan Kode SEB dari pengawas untuk menutup aplikasi.
            </p>
            <div className="mt-4">
              <a
                href={`/seb-quit?sessionId=${sessionId}`}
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
        {exam?.allow_minigame === true && <WaitingMiniGame />}
      </div>
    </main>
  );
}
