"use client";

import TutorialLink from "@/components/tutorial/TutorialLink";
import { useCallback, useEffect, useMemo, useState } from "react";
import { usePathname } from "next/navigation";
import Link from "next/link";
import Button from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import PageHeader from "@/components/ui/page-header";
import ConfirmDialog from "@/components/ui/confirm-dialog";
import { SkeletonLine } from "@/components/ui/loading-state";
import { useToast } from "@/components/ui/toast";
import {
  generateSebCodeForExam,
  getSebCodesOverview,
  revokeSebCodeForExam,
} from "@/app/actions/seb";
import type { SebCodeOverview, SebExamCodeItem } from "@/app/actions/seb";
import { SEB_DOWNLOAD } from "@/lib/seb";

type PendingAction = "generate" | "revoke";

function isExpired(expiresAt: string | null) {
  return Boolean(expiresAt && new Date(expiresAt).getTime() < Date.now());
}

function formatDateTime(value: string) {
  return new Date(value).toLocaleString("id-ID", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function getExamStatus(exam: SebExamCodeItem["exam"]) {
  const now = Date.now();
  const start = new Date(exam.waktu_mulai).getTime();
  const end = new Date(exam.waktu_selesai).getTime();

  if (now < start) return { label: "Belum mulai", className: "bg-[var(--color-info-bg)] text-[var(--color-info-fg)]" };
  if (now > end) return { label: "Selesai", className: "bg-[var(--color-neutral-bg)] text-[var(--color-neutral-fg)]" };
  return { label: "Aktif", className: "bg-[var(--color-success-bg)] text-[var(--color-success-fg)]" };
}

export default function SebCodesManager() {
  const toast = useToast();
  const [overview, setOverview] = useState<SebCodeOverview | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState("");
  const [pending, setPending] = useState<{ examId: string; action: PendingAction } | null>(null);
  const [confirmState, setConfirmState] = useState<{ item: SebExamCodeItem; action: PendingAction } | null>(null);
  const [origin] = useState(() => (typeof window === "undefined" ? "" : window.location.origin));
  const [copiedValue, setCopiedValue] = useState<string | null>(null);
  const pathname = usePathname();
  const basePath = pathname.startsWith("/teacher") ? "/teacher" : "/admin";
  const startUrl = origin ? `${origin}/exam` : "/exam";
  const quitUrl = origin ? `${origin}/api/seb/quit-trigger` : "/api/seb/quit-trigger";

  const fetchOverview = useCallback(async () => {
    setIsLoading(true);
    setError("");
    const result = await getSebCodesOverview();
    if (result.data) {
      setOverview(result.data);
    } else {
      setError(result.error ?? "Gagal memuat Kode Keluar SEB");
    }
    setIsLoading(false);
  }, []);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void fetchOverview();
  }, [fetchOverview]);

  const exams = useMemo(() => overview?.exams ?? [], [overview]);
  const summary = useMemo(() => {
    const active = exams.filter((item) => item.quitCode && !isExpired(item.quitCode.expires_at)).length;
    const expired = exams.filter((item) => item.quitCode && isExpired(item.quitCode.expires_at)).length;
    const empty = exams.filter((item) => !item.quitCode).length;
    return { active, expired, empty };
  }, [exams]);

  const copyText = async (value: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedValue(value);
      window.setTimeout(() => setCopiedValue(null), 1800);
    } catch {
      toast.error("Gagal menyalin. Salin manual dari layar.");
    }
  };

  // Generate without existing code does not need confirmation; regenerate does.
  const handleGenerateClick = (item: SebExamCodeItem) => {
    if (item.quitCode) {
      setConfirmState({ item, action: "generate" });
    } else {
      void runGenerate(item);
    }
  };

  const runGenerate = async (item: SebExamCodeItem) => {
    setPending({ examId: item.exam.id, action: "generate" });
    const result = await generateSebCodeForExam(item.exam.id);
    if (result.error) {
      toast.error(result.error);
    } else {
      toast.success(`Kode Keluar SEB untuk "${item.exam.mapel}" dibuat.`);
    }
    await fetchOverview();
    setPending(null);
    setConfirmState(null);
  };

  const runRevoke = async (item: SebExamCodeItem) => {
    setPending({ examId: item.exam.id, action: "revoke" });
    const result = await revokeSebCodeForExam(item.exam.id);
    if (result.error) {
      toast.error(result.error);
    } else {
      toast.success(`Kode untuk "${item.exam.mapel}" dicabut.`);
    }
    await fetchOverview();
    setPending(null);
    setConfirmState(null);
  };

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Keamanan Ujian"
        title="Kode Keluar SEB Per Ujian"
        description="Satu kode aktif berlaku untuk semua peserta di ujian yang sama, dan tidak berlaku untuk ujian lain."
        icon={
          <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20" fill="currentColor" className="h-6 w-6">
            <path fillRule="evenodd" d="M10 1a4.5 4.5 0 00-4.5 4.5V9H5a2 2 0 00-2 2v6a2 2 0 002 2h10a2 2 0 002-2v-6a2 2 0 00-2-2h-.5V5.5A4.5 4.5 0 0010 1zm3 8V5.5a3 3 0 10-6 0V9h6z" clipRule="evenodd" />
          </svg>
        }
        actions={
          <>
            <Button
              variant="secondary"
              onClick={fetchOverview}
              disabled={isLoading || Boolean(pending)}
              title="Refresh Data"
              aria-label="Refresh data"
            >
              <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20" fill="currentColor" className="h-4 w-4">
                <path fillRule="evenodd" d="M4 2a1 1 0 011 1v2.101a7.002 7.002 0 0111.601 2.566 1 1 0 11-1.885.666A5.002 5.002 0 005.999 7H9a1 1 0 010 2H4a1 1 0 01-1-1V3a1 1 0 011-1zm.008 9.057a1 1 0 011.276.61A5.002 5.002 0 0014.001 13H11a1 1 0 110-2h5a1 1 0 011 1v5a1 1 0 11-2 0v-2.101a7.002 7.002 0 01-11.601-2.566 1 1 0 01.61-1.276z" clipRule="evenodd" />
              </svg>
            </Button>
            <a
              href={SEB_DOWNLOAD.windowsUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center justify-center rounded-[var(--radius-lg)] border border-[var(--color-border)] bg-[var(--color-surface-light)] px-4 py-2 text-sm font-semibold transition-colors hover:bg-[var(--color-surface)]"
            >
              <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20" fill="currentColor" className="mr-2 h-4 w-4">
                <path fillRule="evenodd" d="M10 3a1 1 0 011 1v8.586l2.293-2.293a1 1 0 111.414 1.414l-4 4a1 1 0 01-1.414 0l-4-4a1 1 0 111.414-1.414L9 12.586V4a1 1 0 011-1z" clipRule="evenodd" />
              </svg>
              Download Installer SEB
            </a>
            <a
              href="/api/seb/generate"
              className="inline-flex items-center justify-center rounded-[var(--radius-lg)] border border-[var(--color-success)]/20 bg-[var(--color-success-bg)] px-4 py-2 text-sm font-semibold text-[var(--color-success-fg)] transition-colors hover:opacity-80"
              download
            >
              <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20" fill="currentColor" className="mr-2 h-4 w-4">
                <path fillRule="evenodd" d="M10 3a1 1 0 011 1v8.586l2.293-2.293a1 1 0 111.414 1.414l-4 4a1 1 0 01-1.414 0l-4-4a1 1 0 111.414-1.414L9 12.586V4a1 1 0 011-1z" clipRule="evenodd" />
              </svg>
              Download Config SEB
            </a>
          </>
        }
      />

      {error && (
        <div className="rounded-lg border border-[var(--color-danger)]/25 bg-[var(--color-danger-bg)] p-4 text-sm text-[var(--color-danger-fg)]">
          {error}
        </div>
      )}

      <Card>
        <h2 className="text-lg font-bold">Pasang Safe Exam Browser di Perangkat Siswa</h2>
        <p className="mt-1 text-sm text-[var(--color-text-muted)]">
          Lakukan sekali di setiap komputer/laptop yang dipakai ujian.
        </p>
        <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1">
          <TutorialLink id="C1" label="Cara memasang SEB" />
          <TutorialLink id="C2" label="Kode Keluar SEB" />
          <TutorialLink id="C3" label="SOP pengawas (internal)" />
        </div>
        <ol className="mt-4 grid gap-3 md:grid-cols-3">
          <li className="rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] p-4">
            <p className="text-xs font-bold uppercase tracking-wide text-[var(--color-text-muted)]">Langkah 1</p>
            <p className="mt-1 font-semibold">Install SEB</p>
            <p className="mt-1 text-sm text-[var(--color-text-muted)]">
              Installer Windows (SEB {SEB_DOWNLOAD.windowsVersion}). Bila Google Drive menampilkan peringatan pindai virus, pilih &ldquo;Tetap download&rdquo;.
            </p>
            <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-2">
              <a
                href={SEB_DOWNLOAD.windowsUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center rounded-[var(--radius-md)] bg-[var(--color-primary)] px-3 py-1.5 text-xs font-bold text-white transition-opacity hover:opacity-90"
              >
                Download SEB untuk Windows
              </a>
              <a
                href={SEB_DOWNLOAD.officialUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="text-xs font-semibold text-[var(--color-primary-light)] hover:underline"
              >
                Situs resmi (Windows/macOS) →
              </a>
            </div>
          </li>
          <li className="rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] p-4">
            <p className="text-xs font-bold uppercase tracking-wide text-[var(--color-text-muted)]">Langkah 2</p>
            <p className="mt-1 font-semibold">Download config .seb</p>
            <p className="mt-1 text-sm text-[var(--color-text-muted)]">
              File ini mengunci SEB ke halaman ujian sekolah Anda. Bagikan ke perangkat siswa (flashdisk/grup).
            </p>
            <a
              href="/api/seb/generate"
              download
              className="mt-3 inline-flex items-center rounded-[var(--radius-md)] border border-[var(--color-success)]/20 bg-[var(--color-success-bg)] px-3 py-1.5 text-xs font-bold text-[var(--color-success-fg)] transition-opacity hover:opacity-80"
            >
              Download Config SEB
            </a>
          </li>
          <li className="rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] p-4">
            <p className="text-xs font-bold uppercase tracking-wide text-[var(--color-text-muted)]">Langkah 3</p>
            <p className="mt-1 font-semibold">Buka file .seb</p>
            <p className="mt-1 text-sm text-[var(--color-text-muted)]">
              Klik dua kali file .seb — SEB terbuka layar penuh langsung ke halaman token ujian ({startUrl}).
            </p>
          </li>
        </ol>
      </Card>

      <div className="grid gap-4 lg:grid-cols-[1.2fr_0.8fr]">
        <Card>
          <div className="flex flex-col gap-5">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
              <div>
                <h2 className="text-lg font-bold">Kesiapan Config SEB</h2>
                <p className="mt-1 text-sm text-[var(--color-text-muted)]">
                  Unduh file SEB dari domain resmi yang akan dipakai siswa.
                </p>
              </div>
              <span className="inline-flex w-fit rounded-full border border-[var(--color-warning)]/30 bg-[var(--color-warning-bg)] px-3 py-1 text-xs font-bold text-[var(--color-warning-fg)]">
                Tes di Windows wajib
              </span>
            </div>

            <div className="grid gap-3 md:grid-cols-2">
              <UrlBox
                label="Start URL"
                value={startUrl}
                copied={copiedValue === startUrl}
                onCopy={() => copyText(startUrl)}
              />
              <UrlBox
                label="Quit URL"
                value={quitUrl}
                copied={copiedValue === quitUrl}
                onCopy={() => copyText(quitUrl)}
              />
            </div>

            <div className="rounded-lg border border-[var(--color-warning)]/25 bg-[var(--color-warning-bg)] p-4 text-sm text-[var(--color-warning-fg)]">
              File .seb menyimpan domain saat diunduh. Jika ujian berjalan di domain lain, download ulang config dari domain tersebut sebelum dibagikan.
            </div>
          </div>
        </Card>

        <Card>
          <h2 className="text-lg font-bold">Ringkasan Kode</h2>
          <div className="mt-4 grid grid-cols-4 gap-3">
            <SebStat label="Ujian" value={exams.length} />
            <SebStat label="Aktif" value={summary.active} tone="success" />
            <SebStat label="Kosong" value={summary.empty} tone="warning" />
            <SebStat label="Expired" value={summary.expired} tone="danger" />
          </div>
          <p className="mt-4 text-sm text-[var(--color-text-muted)]">
            Pemakaian kode tidak menghanguskan kode ujian. Status keluar tetap dikunci per sesi siswa.
          </p>
        </Card>
      </div>

      <Card>
        <div className="grid gap-4 lg:grid-cols-2">
          <div>
            <h2 className="text-lg font-bold">Checklist Tes SEB</h2>
            <ol className="mt-4 space-y-2 text-sm text-[var(--color-text-muted)]">
              {[
                "Install Safe Exam Browser di perangkat Windows.",
                "Download config dari domain resmi.",
                "Generate Kode Keluar SEB pada ujian yang akan dipakai.",
                "Buka file .seb di perangkat Windows.",
                "Login siswa test melalui halaman /exam.",
                "Kerjakan dan submit ujian test.",
                "Klik Tutup SEB Sekarang di halaman selesai.",
                "Masukkan Kode Keluar SEB sesuai ujian.",
                "Pastikan aplikasi SEB benar-benar keluar.",
              ].map((item, index) => (
                <li key={item} className="flex gap-3">
                  <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[var(--color-surface)] text-xs font-bold text-[var(--color-text)]">
                    {index + 1}
                  </span>
                  <span>{item}</span>
                </li>
              ))}
            </ol>
          </div>
          <div className="rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] p-4">
            <h3 className="font-bold">SOP Singkat Pengawas</h3>
            <div className="mt-3 space-y-3 text-sm text-[var(--color-text-muted)]">
              <p>Siapkan satu kode aktif untuk setiap ujian yang sedang berjalan.</p>
              <p>Berikan kode hanya ke peserta dari ujian yang sama setelah halaman selesai tampil.</p>
              <p>Jika kode tersebar ke sesi yang salah, regenerate kode pada ujian tersebut.</p>
              <p>Cabut kode setelah sesi ujian selesai agar tidak ada kode aktif yang tertinggal.</p>
              <div className="mt-3 rounded-lg border border-[var(--color-warning)]/25 bg-[var(--color-warning-bg)] p-3 text-[var(--color-warning-fg)]">
                <p className="font-bold">Jalan Pintas Darurat (rahasia pengawas)</p>
                <p className="mt-1">
                  Bila tombol &ldquo;Tutup SEB&rdquo; bermasalah, tekan{" "}
                  <kbd className="rounded bg-black/20 px-1.5 py-0.5 font-mono text-xs font-bold">Ctrl</kbd> +{" "}
                  <kbd className="rounded bg-black/20 px-1.5 py-0.5 font-mono text-xs font-bold">Alt</kbd> +{" "}
                  <kbd className="rounded bg-black/20 px-1.5 py-0.5 font-mono text-xs font-bold">Shift</kbd> +{" "}
                  <kbd className="rounded bg-black/20 px-1.5 py-0.5 font-mono text-xs font-bold">.</kbd>{" "}
                  (titik) <strong>3&times; berturut</strong> dalam 2 detik. Modal keluar darurat akan muncul dan tetap meminta Kode Keluar SEB. Jangan bagikan kombinasi ini ke siswa.
                </p>
              </div>
            </div>
          </div>
        </div>
      </Card>

      <Card padding="none">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-[var(--color-border)] bg-[var(--color-surface)]">
              <tr>
                <th className="px-4 py-3 font-semibold">Ujian</th>
                <th className="px-4 py-3 font-semibold">Token Masuk</th>
                <th className="px-4 py-3 font-semibold">Jadwal</th>
                <th className="px-4 py-3 font-semibold">Kode Keluar</th>
                <th className="px-4 py-3 font-semibold">Status</th>
                <th className="px-4 py-3 text-right font-semibold">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--color-border)]">
              {isLoading ? (
                Array.from({ length: 4 }).map((_, r) => (
                  <tr key={`sk-${r}`}>
                    {Array.from({ length: 6 }).map((_, c) => (
                      <td key={c} className="px-4 py-3">
                        <SkeletonLine className="h-4 w-full" />
                      </td>
                    ))}
                  </tr>
                ))
              ) : exams.length === 0 ? (
                <tr>
                  <td colSpan={6} className="p-8 text-center text-[var(--color-text-muted)]">
                    Belum ada ujian yang bisa diberi Kode Keluar SEB.
                  </td>
                </tr>
              ) : (
                exams.map((item) => {
                  const status = getExamStatus(item.exam);
                  const expired = isExpired(item.quitCode?.expires_at ?? null);
                  const isPendingGenerate =
                    pending?.examId === item.exam.id && pending.action === "generate";
                  const isPendingRevoke =
                    pending?.examId === item.exam.id && pending.action === "revoke";
                  const monitorPath = `${basePath}/exams/${item.exam.id}/monitor`;

                  return (
                    <tr key={item.exam.id} className="hover:bg-[var(--color-surface)]/50">
                      <td className="px-4 py-3">
                        <div className="font-semibold">{item.exam.mapel}</div>
                        <div className="mt-1 text-xs text-[var(--color-text-muted)]">
                          {item.exam.tipe_ujian}
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <button
                          type="button"
                          onClick={() => copyText(item.exam.token)}
                          className="rounded-md border border-[var(--color-border)] bg-[var(--color-surface)] px-2 py-1 font-mono text-xs font-bold tracking-wider text-[var(--color-text)] hover:bg-[var(--color-surface-light)]"
                          title="Salin token masuk"
                        >
                          {copiedValue === item.exam.token ? "Tersalin" : item.exam.token}
                        </button>
                      </td>
                      <td className="px-4 py-3 text-xs text-[var(--color-text-muted)]">
                        <div>{formatDateTime(item.exam.waktu_mulai)}</div>
                        <div>s/d {formatDateTime(item.exam.waktu_selesai)}</div>
                      </td>
                      <td className="px-4 py-3">
                        {item.quitCode ? (
                          <div className="flex items-center gap-2">
                            <span className="font-mono text-lg font-black tracking-widest">
                              {item.quitCode.code}
                            </span>
                            {!expired && (
                              <button
                                type="button"
                                onClick={() => copyText(item.quitCode?.code ?? "")}
                                className="rounded-md border border-[var(--color-border)] px-2 py-1 text-xs font-semibold text-[var(--color-text-muted)] hover:bg-[var(--color-surface)] hover:text-[var(--color-text)]"
                                title="Salin kode keluar"
                              >
                                {copiedValue === item.quitCode.code ? "Tersalin" : "Copy"}
                              </button>
                            )}
                          </div>
                        ) : (
                          <span className="text-sm text-[var(--color-text-muted)]">Belum dibuat</span>
                        )}
                        {item.quitCode?.expires_at && (
                          <div className="mt-1 text-xs text-[var(--color-text-muted)]">
                            Berlaku sampai {formatDateTime(item.quitCode.expires_at)}
                          </div>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex flex-col items-start gap-1.5">
                          <span className={`rounded px-2 py-1 text-xs font-medium ${status.className}`}>
                            {status.label}
                          </span>
                          {item.quitCode ? (
                            <span
                              className={`rounded px-2 py-1 text-xs font-medium ${
                                expired
                                  ? "bg-[var(--color-danger-bg)] text-[var(--color-danger-fg)]"
                                  : "bg-[var(--color-success-bg)] text-[var(--color-success-fg)]"
                              }`}
                            >
                              {expired ? "Kode kedaluwarsa" : "Kode aktif"}
                            </span>
                          ) : (
                            <span className="rounded bg-[var(--color-warning-bg)] px-2 py-1 text-xs font-medium text-[var(--color-warning-fg)]">
                              Perlu generate
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="px-4 py-3 text-right">
                        <div className="flex flex-wrap items-center justify-end gap-1.5">
                          <Link
                            href={monitorPath}
                            className="inline-flex items-center justify-center rounded-[var(--radius-md)] px-3 py-1.5 text-xs font-semibold text-[var(--color-success-fg)] transition-colors hover:bg-[var(--color-success-bg)]"
                          >
                            Monitor
                          </Link>
                          <Button
                            size="sm"
                            variant={item.quitCode ? "secondary" : "primary"}
                            onClick={() => handleGenerateClick(item)}
                            disabled={Boolean(pending)}
                            loading={isPendingGenerate}
                          >
                            {item.quitCode ? "Regenerate" : "Generate"}
                          </Button>
                          {item.quitCode && (
                            <Button
                              size="sm"
                              variant="danger"
                              onClick={() => setConfirmState({ item, action: "revoke" })}
                              disabled={Boolean(pending)}
                              loading={isPendingRevoke}
                            >
                              Cabut
                            </Button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </Card>

      <ConfirmDialog
        open={confirmState !== null}
        title={confirmState?.action === "revoke" ? "Cabut kode aktif?" : "Regenerate kode ujian?"}
        description={
          confirmState?.action === "revoke"
            ? `Kode keluar untuk "${confirmState?.item.exam.mapel}" akan dicabut dan tidak bisa dipakai lagi.`
            : `Kode aktif lama untuk "${confirmState?.item.exam.mapel}" akan dicabut dan diganti kode baru.`
        }
        confirmLabel={confirmState?.action === "revoke" ? "Ya, Cabut" : "Ya, Regenerate"}
        tone={confirmState?.action === "revoke" ? "danger" : "primary"}
        loading={Boolean(pending)}
        onConfirm={() => {
          if (!confirmState) return;
          if (confirmState.action === "revoke") void runRevoke(confirmState.item);
          else void runGenerate(confirmState.item);
        }}
        onCancel={() => setConfirmState(null)}
      />
    </div>
  );
}

function UrlBox({
  label,
  value,
  copied,
  onCopy,
}: {
  label: string;
  value: string;
  copied: boolean;
  onCopy: () => void;
}) {
  return (
    <div className="rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] p-4">
      <div className="mb-2 flex items-center justify-between gap-3">
        <p className="text-xs font-bold uppercase text-[var(--color-text-muted)]">{label}</p>
        <button
          type="button"
          onClick={onCopy}
          className="rounded-md border border-[var(--color-border)] px-2 py-1 text-xs font-semibold text-[var(--color-text-muted)] hover:bg-[var(--color-surface-light)] hover:text-[var(--color-text)]"
        >
          {copied ? "Tersalin" : "Copy"}
        </button>
      </div>
      <p className="break-all font-mono text-sm text-[var(--color-text)]">{value}</p>
    </div>
  );
}

function SebStat({
  label,
  value,
  tone = "neutral",
}: {
  label: string;
  value: number;
  tone?: "neutral" | "success" | "warning" | "danger";
}) {
  const color =
    tone === "success"
      ? "text-[var(--color-success-fg)]"
      : tone === "warning"
        ? "text-[var(--color-warning-fg)]"
        : tone === "danger"
          ? "text-[var(--color-danger-fg)]"
          : "text-[var(--color-text)]";

  return (
    <div className="rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] p-3">
      <p className="text-[10px] font-bold uppercase text-[var(--color-text-muted)]">{label}</p>
      <p className={`mt-1 text-2xl font-bold ${color}`}>{value}</p>
    </div>
  );
}
