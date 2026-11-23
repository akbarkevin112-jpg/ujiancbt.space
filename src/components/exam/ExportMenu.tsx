"use client";

import { useEffect, useRef, useState } from "react";
import { useToast } from "@/components/ui/toast";
import { parseStudentOrderMode, type StudentOrderMode } from "@/lib/student-order";

interface ExportItem {
  format: string;
  label: string;
  desc: string;
  ext: string;
  color: string;
}

const ITEMS: ExportItem[] = [
  { format: "xlsx", label: "Excel", desc: "Rekap lengkap, multi-sheet & bisa diolah", ext: "XLSX", color: "#059669" },
  { format: "pdf", label: "PDF", desc: "Siap cetak + tanda tangan", ext: "PDF", color: "#DC2626" },
  { format: "docx", label: "Word", desc: "Bisa diedit + tanda tangan", ext: "DOC", color: "#2563EB" },
  { format: "csv", label: "CSV", desc: "Data mentah (nilai saja)", ext: "CSV", color: "#64748B" },
];

function Spinner({ className = "" }: { className?: string }) {
  return (
    <svg className={`animate-spin ${className}`} viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
      <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
    </svg>
  );
}

function filenameFromHeader(cd: string | null, fallback: string): string {
  if (!cd) return fallback;
  const star = /filename\*=(?:UTF-8'')?"?([^";]+)"?/i.exec(cd);
  if (star) {
    try {
      return decodeURIComponent(star[1]);
    } catch {
      /* abaikan */
    }
  }
  const plain = /filename="?([^";]+)"?/i.exec(cd);
  return plain ? plain[1] : fallback;
}

const ORDER_OPTIONS: { value: StudentOrderMode; label: string; hint: string }[] = [
  {
    value: "absen",
    label: "No. absen",
    hint: "Per kelas, sesuai nomor absen di menu Roster. Siswa roster yang tidak ikut ujian ikut tercantum.",
  },
  { value: "nama", label: "Nama A–Z", hint: "Per kelas, urut nama A–Z." },
  { value: "nilai", label: "Nilai", hint: "Nilai tertinggi lebih dulu (peringkat)." },
];

const ORDER_STORAGE_KEY = "cbt-export-urut";

/** Format yang termasuk paket berbayar (PDF & Word). CSV/Excel selalu terbuka. */
const PAID_FORMATS = new Set(["pdf", "docx"]);

export default function ExportMenu({
  examId,
  canExportDocs = true,
}: {
  examId: string;
  /** false → item PDF & Word dikunci (paket gratis). */
  canExportDocs?: boolean;
}) {
  const toast = useToast();
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState<string | null>(null);
  // Ingat pilihan urutan terakhir guru (per perangkat). Menu tertutup saat
  // render awal, jadi nilai dari localStorage tidak memicu beda hidrasi.
  const [urut, setUrut] = useState<StudentOrderMode>(() => {
    if (typeof window === "undefined") return "absen";
    try {
      return parseStudentOrderMode(window.localStorage.getItem(ORDER_STORAGE_KEY));
    } catch {
      return "absen";
    }
  });
  const ref = useRef<HTMLDivElement>(null);

  function chooseUrut(value: StudentOrderMode) {
    setUrut(value);
    try {
      window.localStorage.setItem(ORDER_STORAGE_KEY, value);
    } catch {
      /* abaikan */
    }
  }
  const base = `/api/exams/${examId}/export`;

  useEffect(() => {
    if (!open) return;
    function onDown(e: MouseEvent) {
      // Jangan tutup saat sedang memproses (biar indikator tetap terlihat).
      if (loading) return;
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    }
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape" && !loading) setOpen(false);
    }
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open, loading]);

  async function handleExport(item: ExportItem) {
    if (loading) return;
    if (!canExportDocs && PAID_FORMATS.has(item.format)) {
      toast.error("Ekspor PDF & Word tersedia mulai paket Basic. Gunakan Excel/CSV, atau upgrade paket.");
      return;
    }
    setLoading(item.format);
    try {
      const res = await fetch(`${base}?format=${item.format}&urut=${urut}`, { credentials: "same-origin" });
      if (!res.ok) {
        let msg = "Gagal mengekspor file.";
        try {
          const data = await res.json();
          if (data?.error) msg = data.error;
        } catch {
          /* respons bukan JSON */
        }
        throw new Error(msg);
      }
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = filenameFromHeader(res.headers.get("content-disposition"), `hasil-ujian.${item.format}`);
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      toast.success(`File ${item.label} berhasil diunduh.`);
      setOpen(false);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Gagal mengekspor file.");
    } finally {
      setLoading(null);
    }
  }

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        disabled={!!loading}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-busy={!!loading}
        className="flex items-center gap-1.5 rounded-lg bg-emerald-600 px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-emerald-500 disabled:opacity-80"
      >
        {loading ? (
          <>
            <Spinner className="h-4 w-4" />
            Memproses…
          </>
        ) : (
          <>
            <svg viewBox="0 0 20 20" fill="currentColor" className="h-4 w-4" aria-hidden="true">
              <path d="M10.75 2.75a.75.75 0 0 0-1.5 0v8.19L6.97 8.66a.75.75 0 0 0-1.06 1.06l3.5 3.5a.75.75 0 0 0 1.06 0l3.5-3.5a.75.75 0 1 0-1.06-1.06l-2.28 2.28V2.75Z" />
              <path d="M3.5 12.75a.75.75 0 0 0-1.5 0v2.5A2.75 2.75 0 0 0 4.75 18h10.5A2.75 2.75 0 0 0 18 15.25v-2.5a.75.75 0 0 0-1.5 0v2.5c0 .69-.56 1.25-1.25 1.25H4.75c-.69 0-1.25-.56-1.25-1.25v-2.5Z" />
            </svg>
            Ekspor
            <svg viewBox="0 0 20 20" fill="currentColor" className={`h-3.5 w-3.5 transition-transform ${open ? "rotate-180" : ""}`} aria-hidden="true">
              <path fillRule="evenodd" d="M5.23 7.21a.75.75 0 0 1 1.06.02L10 11.17l3.71-3.94a.75.75 0 1 1 1.08 1.04l-4.25 4.5a.75.75 0 0 1-1.08 0L5.21 8.27a.75.75 0 0 1 .02-1.06Z" clipRule="evenodd" />
            </svg>
          </>
        )}
      </button>

      {open && (
        <div
          role="menu"
          className="animate-dialog-in absolute right-0 z-50 mt-2 w-72 overflow-hidden rounded-[var(--radius-lg)] border border-[var(--color-border)] bg-[var(--color-surface-light)] py-1 shadow-token-lg"
        >
          <div className="border-b border-[var(--color-border)] px-3 pb-2.5 pt-1.5">
            <p className="text-[10px] font-bold uppercase tracking-wider text-[var(--color-text-muted)]">Urutan siswa</p>
            <div role="radiogroup" aria-label="Urutan siswa" className="mt-1.5 grid grid-cols-3 gap-1 rounded-lg bg-[var(--color-surface)] p-1">
              {ORDER_OPTIONS.map((option) => (
                <button
                  key={option.value}
                  type="button"
                  role="radio"
                  aria-checked={urut === option.value}
                  onClick={() => chooseUrut(option.value)}
                  disabled={!!loading}
                  className={`rounded-md px-1.5 py-1 text-[11px] font-semibold transition-colors disabled:opacity-60 ${
                    urut === option.value
                      ? "bg-[var(--color-primary)] text-white"
                      : "text-[var(--color-text-muted)] hover:text-[var(--color-text)]"
                  }`}
                >
                  {option.label}
                </button>
              ))}
            </div>
            <p className="mt-1.5 text-[11px] leading-4 text-[var(--color-text-muted)]">
              {ORDER_OPTIONS.find((option) => option.value === urut)?.hint}
            </p>
          </div>
          <p className="px-3 py-1.5 text-[10px] font-bold uppercase tracking-wider text-[var(--color-text-muted)]">Unduh sebagai</p>
          {ITEMS.map((it) => {
            const isLoading = loading === it.format;
            const locked = !canExportDocs && PAID_FORMATS.has(it.format);
            return (
              <button
                key={it.format}
                type="button"
                onClick={() => handleExport(it)}
                disabled={!!loading || locked}
                role="menuitem"
                aria-busy={isLoading}
                title={locked ? "Tersedia mulai paket Basic" : undefined}
                className="flex w-full items-center gap-3 px-3 py-2 text-left transition-colors hover:bg-[var(--color-surface-hover)] disabled:cursor-not-allowed disabled:opacity-60"
              >
                <span
                  className="flex h-8 w-9 shrink-0 items-center justify-center rounded-md text-[9px] font-black text-white"
                  style={{ backgroundColor: it.color }}
                >
                  {isLoading ? <Spinner className="h-4 w-4" /> : it.ext}
                </span>
                <span className="min-w-0">
                  <span className="flex items-center gap-1.5 text-sm font-semibold text-[var(--color-text)]">
                    {it.label}
                    {locked && (
                      <span className="inline-flex items-center gap-0.5 rounded-full bg-[var(--color-surface)] px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wide text-[var(--color-text-muted)]">
                        <svg viewBox="0 0 20 20" fill="currentColor" className="h-2.5 w-2.5" aria-hidden="true">
                          <path fillRule="evenodd" d="M10 1a4.5 4.5 0 0 0-4.5 4.5V9H5a2 2 0 0 0-2 2v6a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-6a2 2 0 0 0-2-2h-.5V5.5A4.5 4.5 0 0 0 10 1zm3 8V5.5a3 3 0 1 0-6 0V9h6z" clipRule="evenodd" />
                        </svg>
                        Basic
                      </span>
                    )}
                  </span>
                  <span className="block truncate text-xs text-[var(--color-text-muted)]">
                    {isLoading ? "Memproses & menyiapkan unduhan…" : locked ? "Upgrade paket untuk membuka format ini" : it.desc}
                  </span>
                </span>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
