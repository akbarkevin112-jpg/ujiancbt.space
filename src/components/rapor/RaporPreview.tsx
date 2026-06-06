"use client";

import { useState } from "react";
import Button from "@/components/ui/button";

type PreviewType = "akademik" | "keasramaan";

export default function RaporPreview({
  semester,
  ringkasKeasramaan,
  student,
  kelas,
  onClose,
}: {
  semester: string;
  ringkasKeasramaan: boolean;
  student?: { rosterId: string; nama: string };
  kelas?: string;
  onClose: () => void;
}) {
  const [type, setType] = useState<PreviewType>("akademik");

  const buildUrl = (inline: boolean) => {
    const p = new URLSearchParams({ type, semester });
    if (student) p.set("student", student.rosterId);
    else if (kelas) p.set("kelas", kelas);
    if (type === "keasramaan" && ringkasKeasramaan) p.set("padat", "1");
    if (inline) p.set("inline", "1");
    return `/api/rapor/export?${p.toString()}`;
  };

  const title = student ? student.nama : `Kelas ${kelas}`;
  const tabCls = (active: boolean) =>
    `rounded-md px-3 py-1.5 text-sm font-semibold transition-colors ${
      active
        ? "bg-[var(--color-primary)]/15 text-[var(--color-primary-light)]"
        : "text-[var(--color-text-muted)] hover:bg-[var(--color-surface-light)]"
    }`;

  return (
    <div className="fixed inset-0 z-50 flex flex-col bg-black/60 p-3 sm:p-6">
      <div className="mx-auto flex h-full w-full max-w-4xl flex-col overflow-hidden rounded-[var(--radius-lg)] border border-[var(--color-border)] bg-[var(--color-surface)] shadow-token-lg">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--color-border)] px-4 py-3">
          <div className="min-w-0">
            <h2 className="truncate text-base font-bold">Pratinjau Rapor</h2>
            <p className="truncate text-xs text-[var(--color-text-muted)]">{title} · {semester}</p>
          </div>
          <div className="flex items-center gap-1.5 rounded-lg border border-[var(--color-border)] bg-[var(--color-surface-light)] p-1">
            <button type="button" className={tabCls(type === "akademik")} onClick={() => setType("akademik")}>
              Akademik
            </button>
            <button type="button" className={tabCls(type === "keasramaan")} onClick={() => setType("keasramaan")}>
              Keasramaan
            </button>
          </div>
        </div>

        {/* PDF inline */}
        <div className="flex-1 bg-[var(--color-surface-light)]">
          <iframe
            key={buildUrl(true)}
            src={buildUrl(true)}
            title={`Pratinjau rapor ${type}`}
            className="h-full w-full"
          />
        </div>

        {/* Footer */}
        <div className="flex items-center justify-end gap-2 border-t border-[var(--color-border)] px-4 py-3">
          <Button type="button" variant="secondary" onClick={onClose}>
            Tutup
          </Button>
          <a
            href={buildUrl(false)}
            className="inline-flex items-center justify-center gap-2 rounded-[var(--radius-lg)] bg-gradient-brand px-4 py-2 text-sm font-semibold text-white shadow-token-sm hover:shadow-token-md"
          >
            Unduh PDF {type === "akademik" ? "Akademik" : "Keasramaan"}
          </a>
        </div>
      </div>
    </div>
  );
}
