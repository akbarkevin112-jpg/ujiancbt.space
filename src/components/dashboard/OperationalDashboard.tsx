import Link from "next/link";
import clsx from "clsx";
import { Card } from "@/components/ui/card";
import Badge from "@/components/ui/badge";
import Button from "@/components/ui/button";
import EmptyState from "@/components/ui/empty-state";
import Icon, { type IconName } from "@/components/ui/icon";
import type { DashboardSummary, DashboardExamItem } from "@/app/actions/dashboard";
import TeacherStatusButton from "@/components/admin/TeacherStatusButton";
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

const TZ = "Asia/Jakarta";
const headingDateFmt = new Intl.DateTimeFormat("id-ID", { timeZone: TZ, weekday: "long", day: "numeric", month: "long" });
const dayKeyFmt = new Intl.DateTimeFormat("en-CA", { timeZone: TZ, year: "numeric", month: "2-digit", day: "2-digit" });
const shortDateFmt = new Intl.DateTimeFormat("id-ID", { timeZone: TZ, day: "numeric", month: "short" });
const timeFmt = new Intl.DateTimeFormat("id-ID", { timeZone: TZ, hour: "2-digit", minute: "2-digit" });

const RESULT_STATUS: Record<string, string> = {
  submitted: "Dikumpulkan",
  time_expired: "Waktu habis",
  exit_verified: "Keluar SEB",
};

function capitalize(text: string) {
  return text.charAt(0).toUpperCase() + text.slice(1);
}

/** Satu baris ringkas tentang paket: tanpa kotak berwarna kecuali perlu perhatian. */
function PlanLine({ plan, role, activeNow }: { plan: EffectivePlan; role: "admin" | "teacher"; activeNow: number }) {
  const isFounding = plan.label.startsWith("Founding");
  const limit = plan.limits.maxConcurrentStudents;
  const nearLimit = activeNow > 0 && activeNow >= limit * 0.8;
  const lapsed = plan.plan === "gratis" && !!plan.planExpiresAt;
  const nearExpiry = plan.plan !== "gratis" && !!plan.planExpiresAt && plan.planDaysLeft <= 14;
  let cta: string | null = null;
  if (role === "admin" && !isFounding) {
    if (plan.isTrial) cta = "Lihat paket sebelum trial habis";
    else if (lapsed) cta = "Paket berakhir — perpanjang";
    else if (nearExpiry) cta = `Perpanjang (sisa ${plan.planDaysLeft} hari)`;
    else if (plan.plan === "gratis") cta = "Tingkatkan paket";
  }
  const attention = plan.isTrial || lapsed || nearExpiry || nearLimit;
  return (
    <div
      className={
        attention
          ? "flex flex-wrap items-center gap-x-3 gap-y-1 rounded-[var(--radius-lg)] border border-[var(--color-danger)]/30 bg-[var(--color-danger-bg)] px-4 py-2.5 text-sm text-[var(--color-danger-fg)]"
          : "flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-[var(--color-text-muted)]"
      }
    >
      <span>
        Paket <strong className="font-semibold text-[var(--color-text)]">{plan.label}</strong> · maks{" "}
        {limit.toLocaleString("id-ID")} peserta bersamaan
        {activeNow > 0 && (
          <>
            {" "}
            · <span className={nearLimit ? "font-semibold" : undefined}>{activeNow.toLocaleString("id-ID")} online sekarang</span>
          </>
        )}
      </span>
      {cta && (
        <Link href="/admin/langganan" className="font-medium text-[var(--color-primary-light)] hover:underline">
          {cta}
        </Link>
      )}
    </div>
  );
}

/** Butir "perlu tindakan": titik merah, judul, keterangan, lalu tombolnya di tempat. */
function TodoItem({ title, description, action, children }: { title: string; description?: string; action?: React.ReactNode; children?: React.ReactNode }) {
  return (
    <li className="border-t border-[var(--color-border)] px-5 py-3.5 first:border-t-0">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <span aria-hidden="true" className="h-[9px] w-[9px] shrink-0 rounded-full bg-[var(--color-danger)]" />
        <div className="min-w-0 flex-1">
          <p className="font-semibold">{title}</p>
          {description && <p className="text-sm text-[var(--color-text-muted)]">{description}</p>}
        </div>
        {action}
      </div>
      {children}
    </li>
  );
}

/** Petak angka. `live` = ada ujian berjalan sekarang: petaknya biru penuh. */
function Stat({ label, value, sub, icon, iconClass, live = false }: { label: string; value: number; sub?: string; icon: IconName; iconClass?: string; live?: boolean }) {
  const soft = live ? "text-white/85" : "text-[var(--color-text-muted)]";
  return (
    <div
      className={clsx(
        "rounded-[var(--radius-xl)] border px-4 py-3.5 shadow-token-sm",
        live ? "border-[#1838bd] bg-[#1e46e0] text-white" : "border-[var(--color-border)] bg-[var(--color-surface)]"
      )}
    >
      <p className={clsx("flex items-center justify-between gap-2 text-sm font-medium", soft)}>
        {label}
        <Icon name={icon} size={20} className={live ? undefined : iconClass} />
      </p>
      <p className="mt-1 text-[34px] font-bold leading-tight tabular-nums">{value.toLocaleString("id-ID")}</p>
      {sub && <p className={clsx("text-[13px]", soft)}>{sub}</p>}
    </div>
  );
}

function examWhen(exam: DashboardExamItem) {
  const start = new Date(exam.waktu_mulai);
  const end = new Date(exam.waktu_selesai);
  const today = dayKeyFmt.format(new Date()) === dayKeyFmt.format(start);
  const range = `${timeFmt.format(start)}–${timeFmt.format(end)}`;
  return today ? range : `${shortDateFmt.format(start)}, ${range}`;
}

export default function OperationalDashboard({
  role,
  isSolo = false,
  userName,
  summary,
  plan,
}: OperationalDashboardProps) {
  const basePath = `/${role}`;
  const { stats } = summary;
  const shortcuts: Array<{ label: string; href: string; icon: IconName }> = [
    { label: "Buat ujian", href: `${basePath}/exams/create`, icon: "plus" },
    { label: "Kelola ujian", href: `${basePath}/exams`, icon: "exam" },
    { label: "Bank soal", href: `${basePath}/bank-soal`, icon: "book" },
    { label: "Kode SEB", href: `${basePath}/seb-codes`, icon: "shield" },
    ...(role === "admin" && !isSolo ? [{ label: "Persetujuan guru", href: "/admin/teachers", icon: "usercheck" as const }] : []),
  ];
  const grading = stats.pendingGradingSummary;
  const showTeacherQueue = role === "admin" && !isSolo && stats.pendingTeachers > 0;
  const hasTodo = stats.pendingGrading > 0 || showTeacherQueue;

  const summaryLine =
    stats.activeExams > 0
      ? `${stats.activeExams} ujian sedang berjalan${stats.upcomingExams > 0 ? `, ${stats.upcomingExams} terjadwal` : ""}.`
      : stats.upcomingExams > 0
        ? `Tidak ada ujian berjalan. ${stats.upcomingExams} ujian terjadwal.`
        : `Selamat datang, ${userName}. Belum ada ujian yang berjalan atau terjadwal.`;

  return (
    <div className="space-y-8">
      <div className="space-y-3">
        <div>
          <h1 className="text-[28px] font-bold leading-tight sm:text-[32px]">{capitalize(headingDateFmt.format(new Date()))}</h1>
          <p className="mt-1.5 text-base text-[var(--color-text-muted)]">{summaryLine}</p>
        </div>
        {plan && <PlanLine plan={plan} role={role} activeNow={stats.activeNow} />}
      </div>

      {hasTodo && (
        <section
          aria-labelledby="todo-title"
          className="overflow-hidden rounded-[var(--radius-xl)] border border-[var(--color-danger-fg)]/40 bg-[var(--color-surface)] shadow-token-sm"
        >
          <h2 id="todo-title" className="border-b border-[var(--color-danger-fg)]/25 bg-[var(--color-danger-bg)] px-5 py-3 text-lg text-[var(--color-danger-fg)]">
            Perlu tindakan
          </h2>
          <ul>
            {stats.pendingGrading > 0 && (
              <TodoItem
                title={`${stats.pendingGrading} siswa menunggu koreksi essay`}
                description={
                  grading.single
                    ? `${grading.single.mapel}. Nilai akhir mereka keluar setelah essay dinilai.`
                    : `Tersebar di ${grading.exams} ujian. Nilai akhir mereka keluar setelah essay dinilai.`
                }
                action={
                  <Link href={pendingGradingHref(`${basePath}/exams`, grading)}>
                    <Button size="sm" variant="danger" tabIndex={-1}>
                      {grading.single ? "Buka koreksi" : "Lihat ujiannya"}
                    </Button>
                  </Link>
                }
              />
            )}
            {showTeacherQueue && (
              <TodoItem
                title={`${stats.pendingTeachers} guru menunggu persetujuan`}
                action={
                  stats.pendingTeachers > summary.pendingTeacherList.length ? (
                    <Link href="/admin/teachers?status=pending" className="text-sm font-medium text-[var(--color-primary-light)] hover:underline">
                      Lihat semua
                    </Link>
                  ) : undefined
                }
              >
                <ul className="mt-1">
                  {summary.pendingTeacherList.map((teacher) => (
                    <li key={teacher.id} className="flex flex-wrap items-center gap-x-4 gap-y-2 py-2 pl-[23px]">
                      <span className="min-w-0 flex-1">
                        <span className="font-medium">{teacher.full_name || "Tanpa nama"}</span>
                        {teacher.created_at && (
                          <span className="text-sm text-[var(--color-text-muted)]">
                            {" "}
                            · daftar {shortDateFmt.format(new Date(teacher.created_at))}
                          </span>
                        )}
                      </span>
                      <span className="inline-flex gap-2">
                        <TeacherStatusButton teacherId={teacher.id} action="approve" variant="success" icon={<Icon name="check" size={15} />}>
                          Setujui
                        </TeacherStatusButton>
                        <TeacherStatusButton teacherId={teacher.id} action="reject" variant="dangerSoft">
                          Tolak
                        </TeacherStatusButton>
                      </span>
                    </li>
                  ))}
                </ul>
              </TodoItem>
            )}
          </ul>
        </section>
      )}

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4 lg:gap-4">
        <Stat icon="play" live={stats.activeExams > 0} iconClass="text-[var(--color-info-fg)]" label="Ujian berjalan" value={stats.activeExams} sub={stats.upcomingExams > 0 ? `${stats.upcomingExams} terjadwal` : undefined} />
        <Stat icon="users" iconClass="text-[var(--color-info-fg)]" label="Siswa login hari ini" value={stats.studentsToday} sub={stats.activeNow > 0 ? `${stats.activeNow} sedang online` : undefined} />
        <Stat icon="check" iconClass="text-[var(--color-success-fg)]" label="Ujian selesai" value={stats.finishedExams} />
        <Stat icon="book" iconClass="text-[var(--color-warning-fg)]" label="Bank soal" value={stats.bankExams} />
      </div>

      <nav aria-label="Pintasan" className="flex flex-wrap items-center gap-2.5">
        <span className="mr-1 text-sm font-semibold text-[var(--color-text-muted)]">Pintasan</span>
        {shortcuts.map((item) => (
          <Link
            key={item.href}
            href={item.href}
            className="focus-ring inline-flex h-10 items-center gap-2 rounded-[var(--radius-md)] border border-[var(--color-border-light)] bg-[var(--color-surface)] px-3.5 text-[15px] font-semibold shadow-token-sm hover:border-[var(--color-primary)] hover:bg-[var(--color-info-bg)] hover:text-[var(--color-info-fg)]"
          >
            <Icon name={item.icon} size={17} className="text-[var(--color-primary-light)]" />
            {item.label}
          </Link>
        ))}
      </nav>

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-[1.6fr_1fr]">
        <Card padding="none" className="overflow-hidden">
          <div className="flex items-center justify-between gap-3 border-b border-[var(--color-border)] px-5 py-4">
            <h2 className="text-lg font-semibold">Ujian berjalan & terjadwal</h2>
            <Link href={`${basePath}/exams`} className="text-[15px] font-semibold text-[var(--color-primary-light)] hover:underline">
              Semua ujian
            </Link>
          </div>
          {summary.activeOrUpcoming.length === 0 ? (
            <EmptyState
              title="Belum ada ujian berjalan"
              description="Buat ujian baru dari tombol di menu samping, atau buka daftar ujian."
            />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[520px] text-left text-[15px]">
                <thead>
                  <tr className="text-[13px] text-[var(--color-text-muted)]">
                    <th scope="col" className="border-b border-[var(--color-border)] py-2.5 pl-5 pr-3 font-semibold">Ujian</th>
                    <th scope="col" className="border-b border-[var(--color-border)] px-3 py-2.5 font-semibold">Waktu</th>
                    <th scope="col" className="border-b border-[var(--color-border)] px-3 py-2.5 font-semibold">Siswa</th>
                    <th scope="col" className="border-b border-[var(--color-border)] py-2.5 pl-3 pr-5 text-right font-semibold">
                      <span className="sr-only">Tindakan</span>
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {summary.activeOrUpcoming.map((exam) => (
                    <tr key={exam.id} className="border-b border-[var(--color-border)] last:border-0">
                      <th scope="row" className="py-3 pl-5 pr-3 font-normal">
                        <span className="block font-medium">{exam.mapel}</span>
                        <span className="block text-[13px] text-[var(--color-text-muted)]">
                          {exam.tipe_ujian === "internal" ? "Ujian di aplikasi" : "Link eksternal"}
                        </span>
                      </th>
                      <td className="whitespace-nowrap px-3 py-3 tabular-nums">{examWhen(exam)}</td>
                      <td className="px-3 py-3">
                        {exam.status === "Aktif" ? (
                          <span className="tabular-nums">
                            {exam.participants} login
                            <span className="block text-[13px] text-[var(--color-text-muted)]">{exam.submitted} sudah kumpul</span>
                          </span>
                        ) : (
                          <Badge>Belum mulai</Badge>
                        )}
                      </td>
                      <td className="py-3 pl-3 pr-5 text-right">
                        <span className="inline-flex gap-1.5">
                          <Link href={`${basePath}/exams/${exam.id}/monitor`}>
                            <Button size="sm" variant={exam.status === "Aktif" ? "primary" : "secondary"} tabIndex={-1}>
                              Pantau
                            </Button>
                          </Link>
                          <Link href={`${basePath}/exams/${exam.id}/results`}>
                            <Button size="sm" variant="soft" tabIndex={-1}>
                              Hasil
                            </Button>
                          </Link>
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>

        <Card padding="none" className="overflow-hidden">
          <div className="border-b border-[var(--color-border)] px-5 py-4">
            <h2 className="text-lg font-semibold">Hasil terbaru</h2>
            <p className="mt-0.5 text-sm text-[var(--color-text-muted)]">Siswa yang terakhir mengumpulkan.</p>
          </div>
          {summary.latestResults.length === 0 ? (
            <p className="px-5 py-4 text-sm text-[var(--color-text-muted)]">Hasil akan muncul setelah siswa mengumpulkan ujian.</p>
          ) : (
            <ul>
              {summary.latestResults.map((result) => (
                <li key={result.sessionId} className="border-t border-[var(--color-border)] first:border-t-0">
                  <Link
                    href={`${basePath}/exams/${result.examId}/results`}
                    className="flex items-center justify-between gap-3 px-5 py-3 hover:bg-[var(--color-surface-light)] hover:text-[var(--color-primary-light)]"
                  >
                    <span className="min-w-0">
                      <span className="block truncate font-medium">{result.nama}</span>
                      <span className="block truncate text-[13px] text-[var(--color-text-muted)]">
                        {[result.kelas, result.mapel, RESULT_STATUS[result.status]].filter(Boolean).join(" · ")}
                      </span>
                    </span>
                    <span className="shrink-0 text-xl font-bold tabular-nums">{result.score ?? "–"}</span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>
    </div>
  );
}
