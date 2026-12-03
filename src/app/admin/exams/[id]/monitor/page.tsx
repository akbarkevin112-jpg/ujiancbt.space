import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getActiveUser } from "@/lib/auth";
import { getMonitorPayload } from "@/app/actions/monitor";
import MonitorTable from "@/components/monitor/MonitorTable";
import Link from "next/link";
import DashboardLayout from "@/components/layout/dashboard-layout";
import ErrorState from "@/components/ui/error-state";
import MonitorMaintenanceNotice from "@/components/monitor/MonitorMaintenanceNotice";
import { isMonitorMaintenance } from "@/lib/monitor-maintenance";
// eslint-disable-next-line @typescript-eslint/no-unused-vars
import ExamNav from "@/components/exam/ExamNav";

export const metadata: Metadata = {
  title: "Live Monitoring — Admin",
  description: "Pantau progres siswa secara realtime.",
};

export default async function AdminMonitorPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ darurat?: string }>;
}) {
  const { id: examId } = await params;
  const { darurat } = await searchParams;

  const session = await getActiveUser();
  if (!session) redirect("/login");
  if (session.profile.role !== "admin" && session.profile.role !== "teacher_solo") redirect("/unauthorized");

  // Pemeliharaan: tampilkan pengumuman tanpa memuat data (hemat kuota database).
  const maintenance = isMonitorMaintenance();
  if (maintenance && darurat !== "1") {
    return (
      <DashboardLayout role="admin" isSolo={session.profile.role === "teacher_solo"} userName={session.profile.full_name}>
        <div className="mb-6">
          <Link href="/admin/exams" className="text-xs text-[var(--color-text-muted)] hover:text-[var(--color-primary-light)]">
            &larr; Daftar Ujian
          </Link>
          <h1 className="mt-1 text-2xl font-bold">Live Monitoring</h1>
        </div>
        <MonitorMaintenanceNotice basePath="/admin" examId={examId} />
      </DashboardLayout>
    );
  }

  const result = await getMonitorPayload(examId);

  if (result.error || !result.data) {
    return (
      <DashboardLayout role="admin" isSolo={session.profile.role === "teacher_solo"} userName={session.profile.full_name}>
        <ErrorState message={result.error ?? "Gagal memuat data monitoring"} />
        <div className="mt-4 text-center">
          <Link href="/admin/exams" className="text-sm text-[var(--color-primary-light)] hover:underline">
            &larr; Kembali ke Daftar Ujian
          </Link>
        </div>
      </DashboardLayout>
    );
  }

  const { exam, totalQuestions, totalBobot, sessions, sebQuitCode, serverTime } = result.data;

  return (
    <DashboardLayout role="admin" isSolo={session.profile.role === "teacher_solo"} userName={session.profile.full_name}>
      {/* Header */}
      <div className="mb-6 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <Link
            href={`/admin/exams?kategori=${exam.kategori ?? "ulangan_harian"}`}
            className="text-xs text-[var(--color-text-muted)] hover:text-[var(--color-primary-light)]"
          >
            &larr; Daftar Ujian
          </Link>
          <h1 className="mt-1 text-2xl font-bold">
            Live Monitoring
          </h1>
          <p className="mt-0.5 text-sm text-[var(--color-text-muted)]">
            {exam.mapel} ·{" "}
            {new Date(exam.waktu_mulai).toLocaleDateString("id-ID", {
              day: "numeric",
              month: "long",
              year: "numeric",
            })}{" "}
            · {totalQuestions} soal
          </p>
        </div>
        <div className="flex items-center gap-2 text-xs text-[var(--color-text-muted)]">
          <span>
            Mulai:{" "}
            <strong className="text-[var(--color-text)]">
              {new Date(exam.waktu_mulai).toLocaleTimeString("id-ID", {
                hour: "2-digit",
                minute: "2-digit",
              })}
            </strong>
          </span>
          <span className="text-[var(--color-border)]">|</span>
          <span>
            Selesai:{" "}
            <strong className="text-[var(--color-text)]">
              {new Date(exam.waktu_selesai).toLocaleTimeString("id-ID", {
                hour: "2-digit",
                minute: "2-digit",
              })}
            </strong>
          </span>
        </div>
      </div>

      {maintenance && (
        <div className="mb-4 rounded-lg border border-[var(--color-warning)]/30 bg-[var(--color-warning-bg)] px-4 py-3 text-sm text-[var(--color-warning-fg)]">
          <strong>Mode darurat</strong> — Live Monitor sedang dalam pemeliharaan. Data tidak diperbarui otomatis; tekan
          tombol Refresh untuk memuat ulang.
        </div>
      )}

      {/* Monitor Table */}
      <MonitorTable
        autoRefresh={!maintenance}
        examId={examId}
        initialSessions={sessions}
        totalQuestions={totalQuestions}
        totalBobot={totalBobot}
        waktuMulai={exam.waktu_mulai}
        waktuSelesai={exam.waktu_selesai}
        initialSebQuitCode={sebQuitCode}
        serverTime={serverTime}
      />
    </DashboardLayout>
  );
}
