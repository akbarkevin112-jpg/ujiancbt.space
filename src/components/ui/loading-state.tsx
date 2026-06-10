import React from "react";
import clsx from "clsx";

/* ─── Spinner ─── */
export function Spinner({ size = "md", className }: { size?: "sm" | "md" | "lg"; className?: string }) {
  const sizes = { sm: "h-4 w-4", md: "h-6 w-6", lg: "h-10 w-10" };
  return (
    <svg
      className={clsx("animate-spin text-[var(--color-accent-light)]", sizes[size], className)}
      xmlns="http://www.w3.org/2000/svg"
      fill="none"
      viewBox="0 0 24 24"
    >
      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
      <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
    </svg>
  );
}

/* ─── Full-page Loading ─── */
export function PageLoading({ message = "Memuat data..." }: { message?: string }) {
  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-4 py-20">
      <Spinner size="lg" />
      <p className="text-sm text-[var(--color-text-muted)]">{message}</p>
    </div>
  );
}

/* ─── Skeleton Line ─── */
export function SkeletonLine({ className }: { className?: string }) {
  return <div className={clsx("skeleton h-4 w-full", className)} />;
}

/* ─── Skeleton untuk laman kerja full-screen (Rekap/Nilai/Pratinjau) ───
   Dipakai oleh loading.tsx laman tanpa sidebar: back-link + judul + tabel. */
export function SkeletonFullPage({ rows = 6, cols = 5 }: { rows?: number; cols?: number }) {
  return (
    <main className="flex flex-1 flex-col gap-6 p-6">
      <div className="space-y-3">
        <SkeletonLine className="h-3 w-24" />
        <SkeletonLine className="h-7 w-64" />
        <SkeletonLine className="h-4 w-48" />
      </div>
      <SkeletonTable rows={rows} cols={cols} />
    </main>
  );
}

/* ─── Skeleton Table ─── */
export function SkeletonTable({ rows = 5, cols = 4 }: { rows?: number; cols?: number }) {
  return (
    <div className="overflow-hidden rounded-[var(--radius-xl)] border border-[var(--color-border)] bg-[var(--color-surface-light)]">
      {/* Header */}
      <div className="flex gap-4 border-b border-[var(--color-border)] bg-[var(--color-surface)] px-4 py-3">
        {Array.from({ length: cols }).map((_, i) => (
          <div key={i} className="skeleton h-3 flex-1 rounded" />
        ))}
      </div>
      {/* Rows */}
      {Array.from({ length: rows }).map((_, r) => (
        <div key={r} className="flex gap-4 border-b border-[var(--color-border)] px-4 py-4 last:border-0">
          {Array.from({ length: cols }).map((_, c) => (
            <div key={c} className="skeleton h-3.5 flex-1 rounded" />
          ))}
        </div>
      ))}
    </div>
  );
}
