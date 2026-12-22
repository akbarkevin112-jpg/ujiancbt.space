"use client";

import React from "react";
import Icon from "@/components/ui/icon";

/**
 * Kotak pilih file untuk impor soal. Input file menutupi seluruh kotak
 * (tak terlihat), jadi klik di mana saja atau seret file ke kotak ini sama-sama
 * jalan tanpa logika drag-and-drop tambahan.
 */
export default function FileDrop({
  accept,
  emptyLabel,
  hint,
  fileName,
  processing,
  processingText,
  inputRef,
  onChange,
}: {
  accept: string;
  emptyLabel: string;
  hint: string;
  fileName: string | null;
  processing: boolean;
  processingText: string;
  inputRef: React.RefObject<HTMLInputElement | null>;
  onChange: (e: React.ChangeEvent<HTMLInputElement>) => void;
}) {
  return (
    <div className="relative flex flex-wrap items-center gap-4 rounded-[var(--radius-lg)] border border-dashed border-[var(--color-border-light)] px-4 py-4 transition-colors focus-within:border-[var(--color-primary)] hover:border-[var(--color-primary-light)] hover:bg-[var(--color-surface-hover)]">
      <input
        type="file"
        accept={accept}
        ref={inputRef}
        onChange={onChange}
        disabled={processing}
        aria-label={fileName ? `Ganti file (${fileName})` : emptyLabel}
        className="peer absolute inset-0 z-10 h-full w-full cursor-pointer opacity-0 disabled:cursor-wait"
      />
      <span className="flex shrink-0 text-[var(--color-nav)] dark:text-[var(--color-info-fg)]">
        <Icon name="file" size={32} strokeWidth={1.6} />
      </span>
      <div className="min-w-0 flex-1 basis-60">
        <p className="truncate font-medium">{fileName ?? emptyLabel}</p>
        <p className="mt-0.5 text-sm text-[var(--color-text-muted)]" aria-live="polite">
          {processing ? processingText : fileName ? "Hasil baca ada di bawah." : hint}
        </p>
      </div>
      <span
        aria-hidden="true"
        className="inline-flex h-9 items-center gap-2 rounded-[var(--radius-md)] border border-[var(--color-border-light)] bg-[var(--color-surface)] px-3.5 text-sm font-medium peer-focus-visible:ring-2 peer-focus-visible:ring-[var(--color-primary)]"
      >
        <Icon name="upload" size={16} />
        {processing ? "Membaca…" : fileName ? "Ganti file" : "Pilih file"}
      </span>
    </div>
  );
}
