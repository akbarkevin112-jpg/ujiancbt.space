import Link from "next/link";
import { Card, StatCard } from "@/components/ui/card";
import Button from "@/components/ui/button";
import EmptyState from "@/components/ui/empty-state";
import PageHeader from "@/components/ui/page-header";
import { formatDateTime } from "@/lib/utils";
import type { DashboardSummary } from "@/app/actions/dashboard";
import type { EffectivePlan } from "@/lib/plan";
import { pendingGradingHref } from "@/lib/pending-grading";

interface OperationalDashboardProps {
  role: "admin" | "teacher";
  /** true bila Guru Mandiri (teacher_solo) yang memakai shell /admin. */
  isSolo?: boolean;
  userName: string;
  summary: DashboardSummary;
  plan?: EffectivePlan | null;
}

function PlanBanner({ plan, role, activeNow }: { plan: EffectivePlan; role: "admin" | "teacher"; activeNow: number }) {
  const isFounding = plan.label.startsWith("Founding");
  const limit = plan.limits.maxConcurrentStudents;
  const nearLimit = activeNow > 0 && activeNow >= limit * 0.8;
  const tone = plan.isTrial
    ? "border-[var(--color-warning)]/30 bg-[var(--color-warning-bg)] text-[var(--color-warning-fg)]"
    : plan.plan === "gratis"
      ? "border-[var(--color-border)] bg-[var(--color-surface-light)] text-[var(--color-text)]"
      : "border-[var(--color-success)]/30 bg-[var(--color-success-bg)] text-[var(--color-success-fg)]";
  return (
    <div className={`flex flex-col gap-2 rounded-[var(--radius-lg)] border px-4 py-3 text-sm sm:flex-row sm:items-center sm:justify-between ${tone}`}>
      <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
        <span className="rounded-full bg-black/10 px-2 py-0.5 text-xs font-bold uppercase tracking-wide">Paket</span>
        <span className="font-semibold">{plan.label}</span>
        <span className="text-xs opacity-80">· maks {limit.toLocaleString("id-ID")} peserta bersamaan</span>
        {activeNow > 0 && (
          <span
            className={`rounded-full px-2 py-0.5 text-xs font-bold ${
              nearLimit ? "bg-[var(--color-warning)]/20 text-[var(--color-warning-fg)]" : "bg-black/10"
            }`}
            title="Peserta yang sedang online/mengerjakan saat ini"
          >
            {activeNow.toLocaleString("id-ID")} aktif sekarang
          </span>
        )}
      </div>
      {role === "admin" && !isFounding && (() => {
        const lapsed = plan.plan === "gratis" && !!plan.planExpiresAt;
        const nearExpiry = plan.plan !== "gratis" && !!plan.planExpiresAt && plan.planDaysLeft <= 14;
        let text: string | null = null;
        if (plan.isTrial) text = "Lihat paket sebelum trial habis →";
        else if (lapsed) text = "Paket berakhir — perpanjang →";
        else if (nearExpiry) text = `Perpanjang (sisa ${plan.planDaysLeft} hari) →`;
        else if (plan.plan === "gratis") text = "Tingkatkan paket →";
        return text ? (
          <Link href="/admin/langganan" className="text-xs font-bold underline-offset-2 hover:underline">
            {text}
          </Link>
        ) : null;
      })()}
    </div>
  );
}

function Icon({ children }: { children: React.ReactNode }) {
  return <span className="text-[var(--color-text-muted)]">{children}</span>;
}

function statusClass(status: string) {
  if (status === "Aktif") return "border-[var(--color-success)]/25 bg-[var(--color-success-bg)] text-[var(--color-success-fg)]";
  if (status === "Belum mulai") return "border-[var(--color-info)]/25 bg-[var(--color-info-bg)] text-[var(--color-info-fg)]";
  return "border-[var(--color-border)] bg-[var(--color-surface)] text-[var(--color-text-muted)]";
}

/** Kartu "perlu tindakan" — hanya tampil bila ada antrean kerja nyata. */
function ActionNeeded({
  role,
  basePath,
  summary,
}: {
  role: "admin" | "teacher";
  basePath: string;
  summary: DashboardSummary;
}) {
  const items: {
    key: string;
    count: number;
    title: string;
    description: string;
    href: string;
    cta: string;
    tone: string;
  }[] = [];

  if (summary.stats.pendingGrading > 0) {
    const grading = summary.stats.pendingGradingSummary;
    items.push({
      key: "grading",
      count: summary.stats.pendingGrading,
      title: `${summary.stats.pendingGrading} siswa menunggu koreksi essay`,
      description: grading.single
        ? `Ujian ${grading.single.mapel}. Nilai akhir siswa muncul setelah essay-nya dinilai.`
        : `Tersebar di ${grading.exams} ujian. Nilai akhir siswa muncul setelah essay-nya dinilai.`,
      href: pendingGradingHref(`${basePath}/exams`, grading),
      cta: grading.single ? "Koreksi sekarang" : "Lihat ujiannya",
      tone: "border-[var(--color-warning)]/30 bg-[var(--color-warning-bg)] text-[var(--color-warning-fg)]",
    });
  }

  if (role === "admin" && summary.stats.pendingTeachers > 0) {
    items.push({
      key: "approval",
      count: summary.stats.pendingTeachers,
      title: `${summary.stats.pendingTeachers} guru menunggu approval`,
      description: "Tinjau registrasi guru baru agar mereka bisa membuka dashboard.",
      href: "/admin/teachers?status=pending",
      cta: "Tinjau guru",
      tone: "border-[var(--color-info)]/30 bg-[var(--color-info-bg)] text-[var(--color-info-fg)]",
    });
  }

  if (items.length === 0) return null;

  return (
    <section className="space-y-3">
      <h2 className="text-lg font-bold">Perlu Tindakan</h2>
      <div className="grid gap-3 sm:grid-cols-2">
        {items.map((item) => (
          <Link
            key={item.key}
            href={item.href}
            className={`group flex items-center justify-between gap-3 rounded-[var(--radius-xl)] border px-4 py-3 shadow-token-sm transition-all duration-150 hover:-translate-y-0.5 hover:shadow-token-md ${item.tone}`}
          >
            <div className="min-w-0">
              <p className="text-sm font-bold">{item.title}</p>
              <p className="mt-0.5 text-xs leading-relaxed opacity-90">{item.description}</p>
            </div>
            <span className="shrink-0 text-xs font-bold underline-offset-2 group-hover:underline">
              {item.cta} →
            </span>
          </Link>
        ))}
      </div>
    </section>
  );
}

export default function OperationalDashboard({
  role,
  isSolo = false,
  userName,
  summary,
  plan,
}: OperationalDashboardProps) {
  const basePath = `/${role}`;
  const label = role === "admin" ? (isSolo ? "Guru Mandiri" : "Admin") : "Guru";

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
    ...(role === "admin" && !isSolo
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
      <PageHeader
        eyebrow={`Dashboard ${label}`}
        title="Operasional Ujian"
        description={`Selamat datang, ${userName}. Pantau kondisi ujian dan buka aksi utama dari satu tempat.`}
        icon={
          <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20" fill="currentColor" className="h-6 w-6">
            <path fillRule="evenodd" d="M9.293 2.293a1 1 0 0 1 1.414 0l7 7A1 1 0 0 1 17 11h-1v6a1 1 0 0 1-1 1h-2a1 1 0 0 1-1-1v-3a1 1 0 0 0-1-1H9a1 1 0 0 0-1 1v3a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1v-6H3a1 1 0 0 1-.707-1.707l7-7Z" clipRule="evenodd" />
          </svg>
        }
        actions={
          <>
            <Link href={`${basePath}/exams/create`}>
              <Button size="sm">Buat Ujian</Button>
            </Link>
            <Link href={`${basePath}/exams`}>
              <Button variant="secondary" size="sm">Daftar Ujian</Button>
            </Link>
          </>
        }
      />

      {plan && <PlanBanner plan={plan} role={role} activeNow={summary.stats.activeNow} />}

      <ActionNeeded role={role} basePath={basePath} summary={summary} />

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
                className="group rounded-[var(--radius-xl)] border border-[var(--color-border)] bg-[var(--color-surface-light)] p-4 shadow-token-sm transition-all duration-150 hover:-translate-y-0.5 hover:border-[var(--color-accent-light)]/50 hover:shadow-token-md"
              >
                <p className="text-sm font-bold transition-colors group-hover:text-[var(--color-accent-fg)]">{item.label}</p>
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
