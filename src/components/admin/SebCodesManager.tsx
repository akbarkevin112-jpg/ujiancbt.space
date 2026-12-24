"use client";

import TutorialLink from "@/components/tutorial/TutorialLink";
import { useCallback, useEffect, useMemo, useState } from "react";
import { usePathname } from "next/navigation";
import clsx from "clsx";
import Button from "@/components/ui/button";
import Badge from "@/components/ui/badge";
import Icon from "@/components/ui/icon";
import PageHeader from "@/components/ui/page-header";
import ConfirmDialog from "@/components/ui/confirm-dialog";
import FilterTiles from "@/components/ui/filter-tiles";
import { DropdownMenu, DropdownItem } from "@/components/ui/dropdown-menu";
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
type CodeFilter = "all" | "active" | "empty" | "expired";

const CARD = "rounded-[var(--radius-lg)] border border-[var(--color-border-light)] bg-[var(--color-surface)]";
const LINK_BTN =
  "inline-flex h-9 items-center gap-2 rounded-[var(--radius-md)] px-3.5 text-sm font-medium transition-colors";

function isExpired(expiresAt: string | null) {
  return Boolean(expiresAt && new Date(expiresAt).getTime() < Date.now());
}

function codeState(item: SebExamCodeItem): Exclude<CodeFilter, "all"> {
  if (!item.quitCode) return "empty";
  return isExpired(item.quitCode.expires_at) ? "expired" : "active";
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

function examPhase(exam: SebExamCodeItem["exam"]) {
  const now = Date.now();
  if (now < new Date(exam.waktu_mulai).getTime()) return "Belum mulai";
  if (now > new Date(exam.waktu_selesai).getTime()) return "Selesai";
  return "Sedang berjalan";
}

export default function SebCodesManager({ initialOverview }: { initialOverview?: SebCodeOverview } = {}) {
  const toast = useToast();
  const [overview, setOverview] = useState<SebCodeOverview | null>(initialOverview ?? null);
  const [isLoading, setIsLoading] = useState(!initialOverview);
  const [error, setError] = useState("");
  const [pending, setPending] = useState<{ examId: string; action: PendingAction } | null>(null);
  const [confirmState, setConfirmState] = useState<{ item: SebExamCodeItem; action: PendingAction } | null>(null);
  const [origin] = useState(() => (typeof window === "undefined" ? "" : window.location.origin));
  const [copiedValue, setCopiedValue] = useState<string | null>(null);
  const [filter, setFilter] = useState<CodeFilter>("all");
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
    if (initialOverview) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void fetchOverview();
  }, [fetchOverview, initialOverview]);

  const exams = useMemo(() => overview?.exams ?? [], [overview]);
  const summary = useMemo(() => {
    const count = (s: CodeFilter) => exams.filter((item) => codeState(item) === s).length;
    return { active: count("active"), expired: count("expired"), empty: count("empty") };
  }, [exams]);
  const shown = filter === "all" ? exams : exams.filter((item) => codeState(item) === filter);

  const copyText = async (value: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedValue(value);
      window.setTimeout(() => setCopiedValue(null), 1800);
    } catch {
      toast.error("Gagal menyalin. Salin manual dari layar.");
    }
  };

  // Membuat kode pertama tidak perlu konfirmasi; mengganti kode yang ada perlu.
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
      toast.success(`Kode keluar SEB untuk "${item.exam.mapel}" dibuat.`);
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
    <div className="space-y-5">
      <PageHeader
        title="Kode SEB"
        description="Siapkan Safe Exam Browser di komputer siswa, lalu atur kode keluar untuk tiap ujian."
        actions={<TutorialLink id="C1" label="Tonton video SEB" />}
      />

      {error && (
        <div className="rounded-[var(--radius-lg)] border border-[var(--color-danger)]/25 bg-[var(--color-danger-bg)] p-4 text-sm text-[var(--color-danger-fg)]">
          {error}
        </div>
      )}

      {/* Pemasangan: sekali per komputer */}
      <section className={clsx(CARD, "p-5 sm:p-6")}>
        <h2 className="text-lg font-semibold">Pasang Safe Exam Browser di perangkat siswa</h2>
        <p className="mt-0.5 text-[15px] text-[var(--color-text-muted)]">
          Cukup sekali per komputer lab. Kerjakan sebelum hari ujian.
        </p>
        <ol className="mt-5 grid gap-7 md:grid-cols-3">
          <li className="flex flex-col gap-2 border-t-[1.5px] border-[var(--color-text)] pt-3.5">
            <span className="text-sm text-[var(--color-text-muted)]">Langkah 1</span>
            <h3 className="text-[17px] font-semibold">Install SEB</h3>
            <p className="text-[15px] text-[var(--color-text-muted)]">
              Installer Windows (SEB {SEB_DOWNLOAD.windowsVersion}). Bila Google Drive memperingatkan pindai virus, pilih &ldquo;Tetap
              download&rdquo;.
            </p>
            <div className="mt-auto flex flex-wrap items-center gap-x-3 gap-y-2 pt-1.5">
              <a
                href={SEB_DOWNLOAD.windowsUrl}
                target="_blank"
                rel="noopener noreferrer"
                className={clsx(LINK_BTN, "border border-[var(--color-border-light)] hover:bg-[var(--color-surface-hover)]")}
              >
                <Icon name="download" size={16} />
                Unduh SEB
              </a>
              <a
                href={SEB_DOWNLOAD.officialUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="text-sm font-medium text-[var(--color-primary-light)] hover:underline"
              >
                Situs resmi (Windows/macOS)
              </a>
            </div>
          </li>
          <li className="flex flex-col gap-2 border-t-[1.5px] border-[var(--color-text)] pt-3.5">
            <span className="text-sm text-[var(--color-text-muted)]">Langkah 2</span>
            <h3 className="text-[17px] font-semibold">Unduh config .seb</h3>
            <p className="text-[15px] text-[var(--color-text-muted)]">
              File ini mengunci SEB ke halaman ujian sekolah Anda. Bagikan ke komputer siswa lewat flashdisk atau grup.
            </p>
            <div className="mt-auto pt-1.5">
              <a
                href="/api/seb/generate"
                download
                className={clsx(LINK_BTN, "bg-[var(--color-primary)] text-white hover:bg-[var(--color-primary-light)]")}
              >
                <Icon name="download" size={16} />
                Unduh config
              </a>
            </div>
          </li>
          <li className="flex flex-col gap-2 border-t-[1.5px] border-[var(--color-text)] pt-3.5">
            <span className="text-sm text-[var(--color-text-muted)]">Langkah 3</span>
            <h3 className="text-[17px] font-semibold">Buka file .seb</h3>
            <p className="text-[15px] text-[var(--color-text-muted)]">
              Klik dua kali file config. SEB terbuka layar penuh langsung ke halaman token ujian.
            </p>
            <p className="mt-auto pt-1.5 text-sm text-[var(--color-text-muted)]">Selesai, siswa tinggal mengetik token.</p>
          </li>
        </ol>
      </section>

      <div className="grid gap-5 lg:grid-cols-2">
        <section className={clsx(CARD, "p-5 sm:p-6")}>
          <h2 className="text-lg font-semibold">Kesiapan config SEB</h2>
          <p className="mt-0.5 text-[15px] text-[var(--color-text-muted)]">Alamat yang tersimpan di file .seb saat diunduh dari domain ini.</p>
          <div className="mt-3">
            <UrlRow label="Start URL" value={startUrl} copied={copiedValue === startUrl} onCopy={() => copyText(startUrl)} />
            <UrlRow label="Quit URL" value={quitUrl} copied={copiedValue === quitUrl} onCopy={() => copyText(quitUrl)} />
          </div>
          <p className="mt-3 flex gap-2 border-t border-[var(--color-border)] pt-3 text-sm text-[var(--color-text-muted)]">
            <span aria-hidden="true" className="mt-1.5 h-[7px] w-[7px] shrink-0 rounded-full bg-[var(--color-danger)]" />
            <span>
              Kalau ujian berjalan di domain lain, unduh ulang config dari domain tersebut sebelum dibagikan. Tes dulu di komputer
              Windows.
            </span>
          </p>
        </section>

        <section className={clsx(CARD, "p-5 sm:p-6")}>
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div>
              <h2 className="text-lg font-semibold">Checklist tes SEB</h2>
              <p className="mt-0.5 text-[15px] text-[var(--color-text-muted)]">Coba sekali dengan siswa uji sebelum hari-H.</p>
            </div>
            <TutorialLink id="C2" label="Kode keluar SEB" />
          </div>
          <ol className="mt-3">
            {[
              "Install Safe Exam Browser di komputer Windows.",
              "Unduh config dari domain resmi.",
              "Buat kode keluar SEB untuk ujian yang akan dipakai.",
              "Buka file .seb di komputer tersebut.",
              "Masuk sebagai siswa uji lewat halaman token.",
              "Kerjakan dan kumpulkan ujian uji.",
              "Klik Tutup SEB sekarang di halaman selesai.",
              "Masukkan kode keluar SEB ujian itu.",
              "Pastikan SEB benar-benar tertutup.",
            ].map((item, index) => (
              <li key={item} className="flex gap-3 border-t border-[var(--color-border)] py-2 text-[15px] first:border-t-0">
                <span className="w-4 shrink-0 tabular-nums text-[var(--color-text-muted)]">{index + 1}</span>
                <span>{item}</span>
              </li>
            ))}
          </ol>
          <details className="group mt-2 border-t border-[var(--color-border)] pt-3">
            <summary className="flex cursor-pointer list-none items-center justify-between gap-2 text-[15px] font-semibold">
              SOP singkat pengawas
              <Icon name="chevd" size={18} className="text-[var(--color-text-muted)] transition-transform group-open:rotate-180" />
            </summary>
            <div className="mt-3 space-y-2 text-sm text-[var(--color-text-muted)]">
              <p>Siapkan satu kode aktif untuk setiap ujian yang sedang berjalan.</p>
              <p>Berikan kode hanya ke peserta ujian yang sama setelah halaman selesai tampil.</p>
              <p>Kalau kode tersebar ke sesi yang salah, ganti kode ujian tersebut.</p>
              <p>Cabut kode setelah sesi ujian selesai agar tidak ada kode aktif yang tertinggal.</p>
              <div className="rounded-[var(--radius-md)] border border-[var(--color-border-light)] bg-[var(--color-surface-hover)] p-3">
                <p className="font-semibold text-[var(--color-text)]">Jalan pintas darurat (rahasia pengawas)</p>
                <p className="mt-1">
                  Bila tombol &ldquo;Tutup SEB&rdquo; bermasalah, tekan <Kbd>Ctrl</Kbd> + <Kbd>Alt</Kbd> + <Kbd>Shift</Kbd> + <Kbd>.</Kbd>{" "}
                  (titik) <strong>3&times; berturut</strong> dalam 2 detik. Jendela keluar darurat muncul dan tetap meminta kode keluar
                  SEB. Jangan bagikan kombinasi ini ke siswa.
                </p>
              </div>
              <TutorialLink id="C3" label="SOP pengawas (internal)" />
            </div>
          </details>
        </section>
      </div>

      {/* Kode keluar per ujian */}
      <section className={clsx(CARD, "overflow-hidden")}>
        <div className="flex flex-wrap items-start justify-between gap-3 px-5 py-4">
          <div className="max-w-2xl">
            <h2 className="text-lg font-semibold">Kode keluar SEB per ujian</h2>
            <p className="mt-0.5 text-[15px] text-[var(--color-text-muted)]">
              Satu kode berlaku untuk semua siswa di ujian yang sama, dan tidak berlaku di ujian lain. Memakai kode tidak
              menghanguskannya; cabut setelah sesi selesai, dan ganti kalau sampai tersebar ke sesi lain.
            </p>
          </div>
          <Button
            variant="secondary"
            size="sm"
            onClick={fetchOverview}
            disabled={isLoading || Boolean(pending)}
            loading={isLoading}
          >
            Muat ulang
          </Button>
        </div>

        <FilterTiles<CodeFilter>
          label="Saring ujian menurut kode"
          active={filter}
          onChange={setFilter}
          className="border-t"
          tiles={[
            { key: "all", label: "Ujian", value: exams.length },
            { key: "active", tone: "success", label: "Kode aktif", value: summary.active },
            { key: "empty", label: "Belum ada kode", value: summary.empty, alert: summary.empty > 0 },
            { key: "expired", tone: "warning", label: "Kedaluwarsa", value: summary.expired },
          ]}
        />

        <div className="overflow-x-auto">
          <table className="w-full min-w-[860px] text-left text-[15px]">
            <thead>
              <tr className="whitespace-nowrap border-b border-[var(--color-border)] text-[13px] text-[var(--color-text-muted)]">
                <th scope="col" className="px-5 py-2.5 font-semibold">Ujian</th>
                <th scope="col" className="px-3 py-2.5 font-semibold">Jadwal</th>
                <th scope="col" className="px-3 py-2.5 font-semibold">Token masuk</th>
                <th scope="col" className="px-3 py-2.5 font-semibold">Kode keluar</th>
                <th scope="col" className="px-3 py-2.5 font-semibold">Status</th>
                <th scope="col" className="px-5 py-2.5 text-right font-semibold">
                  <span className="sr-only">Aksi</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {isLoading && !overview ? (
                Array.from({ length: 4 }).map((_, r) => (
                  <tr key={`sk-${r}`} className="border-b border-[var(--color-border)]">
                    {Array.from({ length: 6 }).map((_, c) => (
                      <td key={c} className="px-4 py-3">
                        <SkeletonLine className="h-4 w-full" />
                      </td>
                    ))}
                  </tr>
                ))
              ) : shown.length === 0 ? (
                <tr>
                  <td colSpan={6} className="p-8 text-center text-[var(--color-text-muted)]">
                    {exams.length === 0 ? "Belum ada ujian yang bisa diberi kode keluar SEB." : "Tidak ada ujian di saringan ini."}
                  </td>
                </tr>
              ) : (
                shown.map((item) => {
                  const state = codeState(item);
                  const busy = pending?.examId === item.exam.id;
                  const monitorPath = `${basePath}/exams/${item.exam.id}/monitor`;
                  const code = item.quitCode?.code ?? "";

                  return (
                    <tr key={item.exam.id} className="border-b border-[var(--color-border)] last:border-b-0">
                      <td className="px-5 py-3 align-top">
                        <span className="block font-semibold">{item.exam.mapel}</span>
                        <span className="block text-sm text-[var(--color-text-muted)]">
                          {item.exam.tipe_ujian} · {examPhase(item.exam)}
                        </span>
                      </td>
                      <td className="whitespace-nowrap px-3 py-3 align-top text-sm text-[var(--color-text-muted)]">
                        <span className="block">{formatDateTime(item.exam.waktu_mulai)}</span>
                        <span className="block">s/d {formatDateTime(item.exam.waktu_selesai)}</span>
                      </td>
                      <td className="px-3 py-3 align-top">
                        <button
                          type="button"
                          onClick={() => copyText(item.exam.token)}
                          title="Salin token masuk"
                          className="font-mono text-[15px] font-semibold tracking-[0.08em] hover:text-[var(--color-primary-light)]"
                        >
                          {copiedValue === item.exam.token ? "Tersalin" : item.exam.token}
                        </button>
                      </td>
                      <td className="px-3 py-3 align-top">
                        {item.quitCode ? (
                          <>
                            <span
                              className={clsx(
                                "block font-mono text-base font-semibold tracking-[0.1em]",
                                state === "expired" && "text-[var(--color-text-muted)] line-through"
                              )}
                            >
                              {code}
                            </span>
                            {item.quitCode.expires_at && (
                              <span className="block text-[13px] text-[var(--color-text-muted)]">
                                {state === "expired" ? "Berakhir" : "Berlaku sampai"} {formatDateTime(item.quitCode.expires_at)}
                              </span>
                            )}
                          </>
                        ) : (
                          <span className="text-[var(--color-text-muted)]">—</span>
                        )}
                      </td>
                      <td className="px-3 py-3 align-top">
                        {state === "active" && <Badge variant="info">Aktif</Badge>}
                        {state === "expired" && <Badge variant="neutral">Kedaluwarsa</Badge>}
                        {state === "empty" && <Badge variant="warning">Belum dibuat</Badge>}
                      </td>
                      <td className="whitespace-nowrap px-5 py-2.5 align-top">
                        <div className="flex items-center justify-end gap-1.5">
                          {state === "active" ? (
                            <Button
                              size="sm"
                              variant="secondary"
                              icon={<Icon name="copy" size={15} />}
                              onClick={() => copyText(code)}
                            >
                              {copiedValue === code ? "Tersalin" : "Salin kode"}
                            </Button>
                          ) : (
                            <Button
                              size="sm"
                              variant={state === "empty" ? "primary" : "secondary"}
                              onClick={() => handleGenerateClick(item)}
                              disabled={Boolean(pending)}
                              loading={busy && pending?.action === "generate"}
                            >
                              Buat kode
                            </Button>
                          )}
                          <DropdownMenu label={`Aksi lain untuk ${item.exam.mapel}`}>
                            {state === "active" && (
                              <DropdownItem onClick={() => handleGenerateClick(item)} disabled={Boolean(pending)}>
                                Ganti kode
                              </DropdownItem>
                            )}
                            <DropdownItem href={monitorPath}>Buka Live Monitor</DropdownItem>
                            {item.quitCode && (
                              <DropdownItem
                                tone="danger"
                                onClick={() => setConfirmState({ item, action: "revoke" })}
                                disabled={Boolean(pending)}
                              >
                                Cabut kode
                              </DropdownItem>
                            )}
                          </DropdownMenu>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </section>

      <ConfirmDialog
        open={confirmState !== null}
        title={confirmState?.action === "revoke" ? "Cabut kode keluar?" : "Ganti kode keluar?"}
        description={
          confirmState?.action === "revoke"
            ? `Kode keluar untuk "${confirmState?.item.exam.mapel}" dicabut dan tidak bisa dipakai lagi.`
            : `Kode lama untuk "${confirmState?.item.exam.mapel}" dicabut dan diganti kode baru.`
        }
        confirmLabel={confirmState?.action === "revoke" ? "Ya, cabut" : "Ya, ganti kode"}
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

function Kbd({ children }: { children: React.ReactNode }) {
  return (
    <kbd className="rounded border border-[var(--color-border-light)] bg-[var(--color-surface)] px-1.5 py-0.5 font-mono text-xs font-semibold text-[var(--color-text)]">
      {children}
    </kbd>
  );
}

function UrlRow({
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
    <div className="flex items-center justify-between gap-2.5 border-t border-[var(--color-border)] py-3 first:border-t-0">
      <div className="min-w-0">
        <span className="block text-[15px] font-medium">{label}</span>
        <span className="block break-all font-mono text-sm text-[var(--color-text-muted)]">{value}</span>
      </div>
      <Button size="sm" variant="ghost" icon={<Icon name="copy" size={15} />} onClick={onCopy}>
        {copied ? "Tersalin" : "Salin"}
      </Button>
    </div>
  );
}
