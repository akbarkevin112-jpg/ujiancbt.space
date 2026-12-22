"use client";

import { Fragment } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import clsx from "clsx";
import type { ExamCategory } from "@/types";
import { EXAM_CATEGORY_LABELS } from "@/types";
import Badge from "@/components/ui/badge";
import Icon from "@/components/ui/icon";
import { getExamEffectiveEndMs } from "@/lib/exam-timing";

/** Data minimum untuk kepala halaman ujian (bentuknya berbeda antar-halaman). */
interface ExamHeadInfo {
  mapel: string;
  kategori?: string | null;
  tipe_ujian?: string | null;
  waktu_mulai?: string | null;
  waktu_selesai?: string | null;
  durasi_per_siswa?: number | null;
  aktif?: boolean | null;
}

interface ExamNavProps {
  examId: string;
  basePath: string; // e.g. "/admin/exams" or "/teacher/exams"
  isInternal: boolean;
  /** false untuk guru yang hanya di-grant akses rekap (sembunyikan Pengaturan/Soal). */
  canManage?: boolean;
  /** Kategori ujian (dipertahankan untuk kompatibilitas pemanggil lama). */
  kategori?: string;
  /** Data ujian → kepala lengkap: judul, status, jadwal, dan tahap yang sedang berjalan. */
  exam?: ExamHeadInfo;
  /** Tombol di kanan judul (mis. Pratinjau, Unduh). */
  actions?: React.ReactNode;
  /** Jumlah siswa yang menunggu koreksi essay → angka di tab Koreksi essay. */
  pendingGrading?: number;
}

type StageKey = "siapkan" | "laksanakan" | "nilai";
type Tab = { label: string; href: string; count?: number };

const TZ = "Asia/Jakarta";
const dayKeyFmt = new Intl.DateTimeFormat("en-CA", { timeZone: TZ, year: "numeric", month: "2-digit", day: "2-digit" });
const dateFmt = new Intl.DateTimeFormat("id-ID", { timeZone: TZ, day: "numeric", month: "short", year: "numeric" });
const timeFmt = new Intl.DateTimeFormat("id-ID", { timeZone: TZ, hour: "2-digit", minute: "2-digit" });

function scheduleText(exam: ExamHeadInfo): string {
  const start = new Date(exam.waktu_mulai ?? "");
  const end = new Date(exam.waktu_selesai ?? "");
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) return "belum dijadwalkan";
  const range =
    dayKeyFmt.format(start) === dayKeyFmt.format(end)
      ? `${dateFmt.format(start)}, ${timeFmt.format(start)}–${timeFmt.format(end)}`
      : `${dateFmt.format(start)}, ${timeFmt.format(start)} s/d ${dateFmt.format(end)}, ${timeFmt.format(end)}`;
  return exam.durasi_per_siswa ? `${range} · ${exam.durasi_per_siswa} menit/siswa` : range;
}

/** Tahap ujian menurut waktunya: sebelum mulai = siapkan, berjalan = laksanakan, sesudah = nilai. */
function currentStage(exam: ExamHeadInfo): StageKey | null {
  const start = new Date(exam.waktu_mulai ?? "").getTime();
  if (Number.isNaN(start) || !exam.waktu_selesai) return null;
  const now = Date.now();
  if (now < start) return "siapkan";
  if (now > getExamEffectiveEndMs({ waktu_mulai: exam.waktu_mulai ?? "", waktu_selesai: exam.waktu_selesai, durasi_per_siswa: exam.durasi_per_siswa ?? null })) return "nilai";
  return "laksanakan";
}

function categoryLabel(kategori?: string | null): string {
  return (EXAM_CATEGORY_LABELS[(kategori ?? "ulangan_harian") as ExamCategory] ?? EXAM_CATEGORY_LABELS.ulangan_harian).full;
}

function StatusChip({ exam, stage }: { exam: ExamHeadInfo; stage: StageKey | null }) {
  if (exam.aktif === false) return <Badge variant="danger">Nonaktif</Badge>;
  if (stage === "laksanakan") return <Badge variant="info">Berjalan</Badge>;
  if (stage === "nilai") return <Badge variant="neutral">Selesai</Badge>;
  if (stage === "siapkan") return <Badge variant="neutral">Belum mulai</Badge>;
  return null;
}

export default function ExamNav({
  examId,
  basePath,
  isInternal,
  canManage = true,
  exam,
  actions,
  pendingGrading = 0,
}: ExamNavProps) {
  const pathname = usePathname();
  const listLabel = basePath.startsWith("/teacher") ? "Ujian saya" : "Ujian";

  // Di sub-halaman, tautan kembali mengarah ke daftar induknya: buat/edit/impor
  // soal → Soal; detail koreksi → Koreksi essay; selain itu → daftar ujian.
  let backHref = basePath;
  let backLabel = listLabel;
  if (pathname.includes(`/${examId}/questions/`)) {
    backHref = `${basePath}/${examId}/questions`;
    backLabel = "Soal";
  } else if (pathname.includes(`/${examId}/grade/`)) {
    backHref = `${basePath}/${examId}/grade`;
    backLabel = "Koreksi essay";
  }

  const base = `${basePath}/${examId}`;
  // Tab disusun menurut urutan kerja: Siapkan → Laksanakan → Nilai.
  const stages: Array<{ key: StageKey; label: string; tabs: Tab[] }> = [
    {
      key: "siapkan" as const,
      label: "Siapkan",
      tabs: [
        canManage && isInternal ? { label: "Soal", href: `${base}/questions` } : null,
        canManage ? { label: "Pengaturan", href: `${base}/edit` } : null,
      ].filter((t): t is Tab => t !== null),
    },
    { key: "laksanakan" as const, label: "Laksanakan", tabs: [{ label: "Live Monitor", href: `${base}/monitor` }] },
    {
      key: "nilai" as const,
      label: "Nilai",
      tabs: [
        isInternal ? { label: "Koreksi essay", href: `${base}/grade`, count: pendingGrading } : null,
        { label: "Hasil", href: `${base}/results` },
      ].filter((t): t is Tab => t !== null),
    },
  ].filter((s) => s.tabs.length > 0);

  const now = exam ? currentStage(exam) : null;

  return (
    <div className="mb-6 border-b border-[var(--color-border)]">
      <Link
        href={backHref}
        className="inline-flex items-center gap-1.5 text-sm text-[var(--color-text-muted)] transition-colors hover:text-[var(--color-text)]"
      >
        <Icon name="chevl" size={14} />
        {backLabel}
      </Link>

      {exam && (
        <div className="mt-1.5 flex flex-wrap items-center justify-between gap-4">
          <div className="min-w-0">
            <div className="flex flex-wrap items-baseline gap-x-3.5 gap-y-1">
              <h1 className="text-[26px] font-semibold leading-tight text-[var(--color-text)] sm:text-[32px]">{exam.mapel}</h1>
              <StatusChip exam={exam} stage={now} />
            </div>
            <p className="mt-1 text-[15px] text-[var(--color-text-muted)]">
              {categoryLabel(exam.kategori)}
              {exam.tipe_ujian && exam.tipe_ujian !== "internal" ? " · Link eksternal" : ""} · {scheduleText(exam)}
            </p>
          </div>
          {actions && <div className="flex flex-wrap items-center gap-2.5">{actions}</div>}
        </div>
      )}

      <nav aria-label="Menu ujian" className="mt-3.5 flex flex-wrap items-center gap-x-5 gap-y-1 overflow-x-auto">
        {stages.map((stage, i) => {
          const isNow = stage.key === now;
          return (
            <Fragment key={stage.key}>
              {i > 0 && <span aria-hidden="true" className="h-[22px] w-px bg-[var(--color-border-light)]" />}
              <div role="group" aria-label={stage.label} className="flex items-center gap-x-4">
                <span
                  className={clsx(
                    "whitespace-nowrap rounded-[4px] px-2 py-0.5 text-xs",
                    isNow
                      ? "bg-[var(--color-info-bg)] font-semibold text-[var(--color-info-fg)]"
                      : "bg-[var(--color-surface-hover)] text-[var(--color-text-muted)]"
                  )}
                >
                  {i + 1} {stage.label}
                  {isNow ? " · sekarang" : ""}
                </span>
                {stage.tabs.map((tab) => {
                  const active = pathname === tab.href || pathname.startsWith(`${tab.href}/`);
                  return (
                    <Link
                      key={tab.href}
                      href={tab.href}
                      aria-current={active ? "page" : undefined}
                      className={clsx(
                        "inline-flex items-center gap-1.5 whitespace-nowrap border-b-2 px-0.5 py-2.5 text-[15px] transition-colors",
                        active
                          ? "border-[var(--color-primary)] font-semibold text-[var(--color-text)]"
                          : "border-transparent text-[var(--color-text-muted)] hover:text-[var(--color-text)]"
                      )}
                    >
                      {tab.label}
                      {tab.count ? (
                        <span className="rounded-full bg-[var(--color-danger)] px-1.5 text-xs font-semibold leading-5 text-white">
                          {tab.count}
                        </span>
                      ) : null}
                    </Link>
                  );
                })}
              </div>
            </Fragment>
          );
        })}
      </nav>
    </div>
  );
}
