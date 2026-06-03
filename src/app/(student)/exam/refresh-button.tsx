"use client";

export default function RefreshButton() {
  return (
    <button
      type="button"
      onClick={() => window.location.reload()}
      aria-label="Muat ulang halaman"
      className="mt-4 flex w-full items-center justify-center gap-2 rounded-[var(--radius-lg)] border border-[var(--color-border)] bg-[var(--color-surface)] px-4 py-2.5 text-sm font-semibold text-[var(--color-text-muted)] transition-colors hover:bg-[var(--color-surface-hover)] hover:text-[var(--color-text)]"
    >
      <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20" fill="currentColor" className="h-4 w-4">
        <path
          fillRule="evenodd"
          d="M15.312 11.424a5.5 5.5 0 0 1-9.201 2.466l-.312-.311h1.633a.75.75 0 0 0 0-1.5H3.75a.75.75 0 0 0-.75.75v3.682a.75.75 0 0 0 1.5 0v-1.762l.343.343a7 7 0 0 0 11.712-3.138.75.75 0 0 0-1.443-.39ZM4.688 8.576a5.5 5.5 0 0 1 9.201-2.466l.312.311h-1.633a.75.75 0 0 0 0 1.5h3.682a.75.75 0 0 0 .75-.75V3.498a.75.75 0 0 0-1.5 0v1.762l-.343-.343A7 7 0 0 0 3.245 8.055a.75.75 0 0 0 1.443.39Z"
          clipRule="evenodd"
        />
      </svg>
      Muat Ulang Halaman
    </button>
  );
}
