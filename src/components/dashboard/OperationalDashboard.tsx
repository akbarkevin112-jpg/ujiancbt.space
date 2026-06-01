import Link from "next/link";
import { Card, StatCard } from "@/components/ui/card";
import Button from "@/components/ui/button";
import EmptyState from "@/components/ui/empty-state";
import { formatDateTime } from "@/lib/utils";
import type { DashboardSummary } from "@/app/actions/dashboard";

interface OperationalDashboardProps {
  role: "admin" | "teacher";
  userName: string;
  summary: DashboardSummary;
}

function Icon({ children }: { children: React.ReactNode }) {
  return <span className="text-[var(--color-text-muted)]">{children}</span>;
}

function statusClass(status: string) {
  if (status === "Aktif") return "border-emerald-500/25 bg-emerald-500/10 text-emerald-300";
  if (status === "Belum mulai") return "border-blue-500/25 bg-blue-500/10 text-blue-300";
  return "border-[var(--color-border)] bg-[var(--color-surface)] text-[var(--color-text-muted)]";
}

export default function OperationalDashboard({
  role,
  userName,
  summary,
}: OperationalDashboardProps) {
  const basePath = `/${role}`;
  const label = role === "admin" ? "Admin" : "Guru";

  const shortcuts = [
    {
      label: "Buat Ujian",
      href: `${basePath}/exams/create`,
      tone: "primary",
      description: "Siapkan token, jadwal, dan kode pengawas.",
    },
    {
      label: "Kelola Ujian",
      href: `${basePath}/exams`,
      tone: "secondary",
      description: "Edit ujian, soal, monitor, dan hasil.",
    },
    {
      label: "Bank Soal",
      href: `${basePath}/bank-soal`,
      tone: "secondary",
      description: "Kelola sumber soal yang bisa dikloning.",
    },
    {
      label: "Kode SEB",
      href: `${basePath}/seb-codes`,
      tone: "secondary",
      description: "Buat Kode Keluar SEB sekali pakai.",
    },
    ...(role === "admin"
      ? [
          {
            label: "Approval Guru",
            href: "/admin/teachers",
            tone: "secondary",
            description: "Tinjau registrasi, approve, reject, atau suspend guru.",
          },
        ]
      : []),
  ] as const;

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-[var(--color-primary-light)]">
            Dashboard {label}
          </p>
          <h1 className="mt-1 text-2xl font-bold">Operasional Ujian</h1>
          <p className="mt-1 text-sm text-[var(--color-text-muted)]">
            Selamat datang, {userName}. Pantau kondisi ujian dan buka aksi utama dari satu tempat.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <Link href={`${basePath}/exams/create`}>
            <Button size="sm">Buat Ujian</Button>
          </Link>
          <Link href={`${basePath}/exams`}>
            <Button variant="secondary" size="sm">Daftar Ujian</Button>
          </Link>
        </div>
      </div>

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Ujian Aktif"
          value={summary.stats.activeExams}
          trend={summary.stats.activeExams > 0 ? "up" : "neutral"}
          icon={
            <Icon>
              <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20" fill="currentColor" className="h-5 w-5">
                <path fillRule="evenodd" d="M10 18a8 8 0 1 0 0-16 8 8 0 0 0 0 16Zm.75-11.25a.75.75 0 0 0-1.5 0v3.69l-2.03 2.03a.75.75 0 0 0 1.06 1.06l2.25-2.25a.75.75 0 0 0 .22-.53v-4Z" clipRule="evenodd" />
              </svg>
            </Icon>
          }
        />
        <StatCard label="Siswa Login Hari Ini" value={summary.stats.studentsToday} trend="neutral" />
        <StatCard label="Ujian Selesai" value={summary.stats.finishedExams} trend="neutral" />
        <StatCard label="Bank Soal" value={summary.stats.bankExams} trend="neutral" />
      </div>

      <div className="grid gap-6 xl:grid-cols-[1.2fr_0.8fr]">
        <section className="space-y-3">
          <div className="flex items-center justify-between gap-3">
            <h2 className="text-lg font-bold">Ujian Aktif dan Terjadwal</h2>
            <Link href={`${basePath}/exams`} className="text-xs font-semibold text-[var(--color-primary-light)] hover:underline">
              Lihat semua
            </Link>
          </div>

          <Card padding="none" className="overflow-hidden">
            {summary.activeOrUpcoming.length === 0 ? (
              <EmptyState
                title="Belum ada ujian berjalan"
                description="Buat ujian baru atau cek daftar ujian yang sudah selesai."
                action={
                  <Link href={`${basePath}/exams/create`}>
                    <Button size="sm">Buat Ujian</Button>
                  </Link>
                }
              />
            ) : (
              <div className="divide-y divide-[var(--color-border)]">
                {summary.activeOrUpcoming.map((exam) => (
                  <div key={exam.id} className="grid gap-3 p-4 lg:grid-cols-[1fr_auto] lg:items-center">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className={`rounded-md border px-2 py-1 text-xs font-bold ${statusClass(exam.status)}`}>
                          {exam.status}
                        </span>
                        <span className="text-xs uppercase text-[var(--color-text-muted)]">
                          {exam.tipe_ujian}
                        </span>
                      </div>
                      <h3 className="mt-2 truncate text-sm font-bold">{exam.mapel}</h3>
                      <p className="mt-1 text-xs text-[var(--color-text-muted)]">
                        Mulai {formatDateTime(exam.waktu_mulai)}
                      </p>
                      <p className="mt-1 text-xs text-[var(--color-text-muted)]">
                        {exam.participants} siswa login, {exam.submitted} selesai
                      </p>
                    </div>

                    <div className="flex flex-wrap gap-2">
                      <Link href={`${basePath}/exams/${exam.id}/monitor`}>
                        <Button size="sm" variant="secondary">Monitor</Button>
                      </Link>
                      <Link href={`${basePath}/exams/${exam.id}/results`}>
                        <Button size="sm" variant="ghost">Hasil</Button>
                      </Link>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </Card>
        </section>

        <section className="space-y-3">
          <h2 className="text-lg font-bold">Shortcut Kerja</h2>
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-1">
            {shortcuts.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                className="rounded-[var(--radius-xl)] border border-[var(--color-border)] bg-[var(--color-surface-light)] p-4 transition-colors hover:border-[var(--color-primary-light)]/60 hover:bg-[var(--color-surface-hover)]"
              >
                <p className="text-sm font-bold">{item.label}</p>
                <p className="mt-1 text-xs leading-relaxed text-[var(--color-text-muted)]">{item.description}</p>
              </Link>
            ))}
          </div>
        </section>
      </div>

      <section className="space-y-3">
        <div className="flex items-center justify-between gap-3">
          <h2 className="text-lg font-bold">Hasil Terbaru</h2>
          <Link href={`${basePath}/exams`} className="text-xs font-semibold text-[var(--color-primary-light)] hover:underline">
            Buka rekap
          </Link>
        </div>

        <Card padding="none" className="overflow-hidden">
          {summary.latestResults.length === 0 ? (
            <EmptyState
              title="Belum ada hasil masuk"
              description="Hasil akan muncul setelah siswa mengumpulkan ujian."
            />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="border-b border-[var(--color-border)] bg-[var(--color-surface)]">
                  <tr>
                    <th className="px-4 py-3 text-left text-xs font-semibold uppercase text-[var(--color-text-muted)]">Siswa</th>
                    <th className="px-4 py-3 text-left text-xs font-semibold uppercase text-[var(--color-text-muted)]">Ujian</th>
                    <th className="px-4 py-3 text-left text-xs font-semibold uppercase text-[var(--color-text-muted)]">Status</th>
                    <th className="px-4 py-3 text-right text-xs font-semibold uppercase text-[var(--color-text-muted)]">Skor</th>
                  </tr>
                </thead>
                <tbody>
                  {summary.latestResults.map((result) => (
                    <tr key={result.sessionId} className="border-b border-[var(--color-border)] last:border-0">
                      <td className="px-4 py-3">
                        <p className="font-medium">{result.nama}</p>
                        <p className="text-xs text-[var(--color-text-muted)]">{result.kelas}</p>
                      </td>
                      <td className="px-4 py-3 text-[var(--color-text-muted)]">{result.mapel}</td>
                      <td className="px-4 py-3 text-[var(--color-text-muted)]">{result.status}</td>
                      <td className="px-4 py-3 text-right font-bold">
                        {result.score ?? "-"}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>
      </section>
    </div>
  );
}
