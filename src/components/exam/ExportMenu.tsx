"use client";

import { useEffect, useRef, useState } from "react";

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

export default function ExportMenu({ examId }: { examId: string }) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    function onDown(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    }
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") setOpen(false);
    }
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const base = `/api/exams/${examId}/export`;

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-haspopup="menu"
        aria-expanded={open}
        className="flex items-center gap-1.5 rounded-lg bg-emerald-600 px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-emerald-500"
      >
        <svg viewBox="0 0 20 20" fill="currentColor" className="h-4 w-4" aria-hidden="true">
          <path d="M10.75 2.75a.75.75 0 0 0-1.5 0v8.19L6.97 8.66a.75.75 0 0 0-1.06 1.06l3.5 3.5a.75.75 0 0 0 1.06 0l3.5-3.5a.75.75 0 1 0-1.06-1.06l-2.28 2.28V2.75Z" />
          <path d="M3.5 12.75a.75.75 0 0 0-1.5 0v2.5A2.75 2.75 0 0 0 4.75 18h10.5A2.75 2.75 0 0 0 18 15.25v-2.5a.75.75 0 0 0-1.5 0v2.5c0 .69-.56 1.25-1.25 1.25H4.75c-.69 0-1.25-.56-1.25-1.25v-2.5Z" />
        </svg>
        Ekspor
        <svg viewBox="0 0 20 20" fill="currentColor" className={`h-3.5 w-3.5 transition-transform ${open ? "rotate-180" : ""}`} aria-hidden="true">
          <path fillRule="evenodd" d="M5.23 7.21a.75.75 0 0 1 1.06.02L10 11.17l3.71-3.94a.75.75 0 1 1 1.08 1.04l-4.25 4.5a.75.75 0 0 1-1.08 0L5.21 8.27a.75.75 0 0 1 .02-1.06Z" clipRule="evenodd" />
        </svg>
      </button>

      {open && (
        <div
          role="menu"
          className="animate-dialog-in absolute right-0 z-50 mt-2 w-72 overflow-hidden rounded-[var(--radius-lg)] border border-[var(--color-border)] bg-[var(--color-surface-light)] py-1 shadow-token-lg"
        >
          <p className="px-3 py-1.5 text-[10px] font-bold uppercase tracking-wider text-[var(--color-text-muted)]">Unduh sebagai</p>
          {ITEMS.map((it) => (
            <a
              key={it.format}
              href={`${base}?format=${it.format}`}
              download
              onClick={() => setOpen(false)}
              role="menuitem"
              className="flex items-center gap-3 px-3 py-2 text-left transition-colors hover:bg-[var(--color-surface-hover)]"
            >
              <span
                className="flex h-8 w-9 shrink-0 items-center justify-center rounded-md text-[9px] font-black text-white"
                style={{ backgroundColor: it.color }}
              >
                {it.ext}
              </span>
              <span className="min-w-0">
                <span className="block text-sm font-semibold text-[var(--color-text)]">{it.label}</span>
                <span className="block truncate text-xs text-[var(--color-text-muted)]">{it.desc}</span>
              </span>
            </a>
          ))}
        </div>
      )}
    </div>
  );
}
