"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { usePathname } from "next/navigation";
import Button from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import {
  generateSebCodeForExam,
  getSebCodesOverview,
  revokeSebCodeForExam,
} from "@/app/actions/seb";
import type { SebCodeOverview, SebExamCodeItem } from "@/app/actions/seb";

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

  if (now < start) return { label: "Belum mulai", className: "bg-blue-500/10 text-blue-400" };
  if (now > end) return { label: "Selesai", className: "bg-slate-500/10 text-slate-400" };
  return { label: "Aktif", className: "bg-emerald-500/10 text-emerald-400" };
}

export default function SebCodesManager() {
  const [overview, setOverview] = useState<SebCodeOverview | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState("");
  const [pending, setPending] = useState<{ examId: string; action: PendingAction } | null>(null);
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
      alert("Gagal menyalin. Salin manual dari layar.");
    }
  };

  const handleGenerate = async (item: SebExamCodeItem) => {
    if (
      item.quitCode &&
      !window.confirm("Regenerate kode ujian ini? Kode aktif lama akan dicabut.")
    ) {
      return;
    }

    setPending({ examId: item.exam.id, action: "generate" });
    const result = await generateSebCodeForExam(item.exam.id);
    if (result.error) {
      alert(result.error);
    }
    await fetchOverview();
    setPending(null);
  };

  const handleRevoke = async (item: SebExamCodeItem) => {
    if (!window.confirm("Cabut kode aktif untuk ujian ini?")) return;

    setPending({ examId: item.exam.id, action: "revoke" });
    const result = await revokeSebCodeForExam(item.exam.id);
    if (result.error) {
      alert(result.error);
    }
    await fetchOverview();
    setPending(null);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold">Kode Keluar SEB Per Ujian</h1>
          <p className="mt-1 text-sm text-[var(--color-text-muted)]">
            Satu kode aktif berlaku untuk semua peserta di ujian yang sama, dan tidak berlaku untuk ujian lain.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button
            variant="secondary"
            onClick={fetchOverview}
            disabled={isLoading || Boolean(pending)}
            title="Refresh Data"
          >
            <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20" fill="currentColor" className="h-4 w-4">
              <path fillRule="evenodd" d="M4 2a1 1 0 011 1v2.101a7.002 7.002 0 0111.601 2.566 1 1 0 11-1.885.666A5.002 5.002 0 005.999 7H9a1 1 0 010 2H4a1 1 0 01-1-1V3a1 1 0 011-1zm.008 9.057a1 1 0 011.276.61A5.002 5.002 0 0014.001 13H11a1 1 0 110-2h5a1 1 0 011 1v5a1 1 0 11-2 0v-2.101a7.002 7.002 0 01-11.601-2.566 1 1 0 01.61-1.276z" clipRule="evenodd" />
            </svg>
          </Button>
          <a
            href="/api/seb/generate"
            className="inline-flex items-center justify-center rounded-[var(--radius-md)] border border-emerald-500/20 bg-emerald-500/10 px-4 py-2 text-sm font-semibold text-emerald-600 transition-colors hover:bg-emerald-500/20 dark:text-emerald-400"
            download
          >
            <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20" fill="currentColor" className="mr-2 h-4 w-4">
              <path fillRule="evenodd" d="M10 3a1 1 0 011 1v8.586l2.293-2.293a1 1 0 111.414 1.414l-4 4a1 1 0 01-1.414 0l-4-4a1 1 0 111.414-1.414L9 12.586V4a1 1 0 011-1z" clipRule="evenodd" />
            </svg>
            Download Config SEB
          </a>
        </div>
      </div>

      {error && (
        <div className="rounded-lg border border-red-500/25 bg-red-500/10 p-4 text-sm text-red-300">
          {error}
        </div>
      )}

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
              <span className="inline-flex w-fit rounded-full border border-amber-500/30 bg-amber-500/10 px-3 py-1 text-xs font-bold text-amber-400">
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

            <div className="rounded-lg border border-amber-500/25 bg-amber-500/10 p-4 text-sm text-amber-200">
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
                <tr>
                  <td colSpan={6} className="p-8 text-center text-[var(--color-text-muted)]">
                    Memuat data...
                  </td>
                </tr>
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
                                  ? "bg-red-500/10 text-red-400"
                                  : "bg-emerald-500/10 text-emerald-400"
                              }`}
                            >
                              {expired ? "Kode kedaluwarsa" : "Kode aktif"}
                            </span>
                          ) : (
                            <span className="rounded bg-amber-500/10 px-2 py-1 text-xs font-medium text-amber-400">
                              Perlu generate
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="px-4 py-3 text-right">
                        <div className="flex flex-wrap items-center justify-end gap-1.5">
                          <a
                            href={monitorPath}
                            className="inline-flex items-center justify-center rounded-[var(--radius-md)] px-3 py-1.5 text-xs font-semibold text-emerald-400 transition-colors hover:bg-emerald-500/10"
                          >
                            Monitor
                          </a>
                          <Button
                            size="sm"
                            variant={item.quitCode ? "secondary" : "primary"}
                            onClick={() => handleGenerate(item)}
                            disabled={Boolean(pending)}
                            loading={isPendingGenerate}
                          >
                            {item.quitCode ? "Regenerate" : "Generate"}
                          </Button>
                          {item.quitCode && (
                            <Button
                              size="sm"
                              variant="danger"
                              onClick={() => handleRevoke(item)}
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
      ? "text-emerald-400"
      : tone === "warning"
        ? "text-amber-400"
        : tone === "danger"
          ? "text-red-400"
          : "text-[var(--color-text)]";

  return (
    <div className="rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] p-3">
      <p className="text-[10px] font-bold uppercase text-[var(--color-text-muted)]">{label}</p>
      <p className={`mt-1 text-2xl font-bold ${color}`}>{value}</p>
    </div>
  );
}
