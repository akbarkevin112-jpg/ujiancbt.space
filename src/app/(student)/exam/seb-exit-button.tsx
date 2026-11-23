"use client";

import SebEmergencyExit, { openSebExitDialog } from "@/components/student/SebEmergencyExit";

/**
 * Jalur keluar SEB dari laman token: hanya dirender saat halaman dibuka dari SEB.
 * Tetap butuh Kode Keluar SEB dari pengawas (diverifikasi server), jadi siswa tidak
 * bisa menutup SEB sendiri. Kombinasi darurat Shift + ~ (3x) juga membuka dialog yang sama.
 */
export default function SebExitButton() {
  return (
    <>
      <button
        type="button"
        onClick={openSebExitDialog}
        className="mt-3 flex w-full items-center justify-center gap-2 rounded-[var(--radius-lg)] border border-[var(--color-danger)]/30 bg-transparent px-4 py-2.5 text-sm font-semibold text-[var(--color-danger-fg)] transition-colors hover:bg-[var(--color-danger-bg)]"
      >
        <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} className="h-4 w-4" aria-hidden="true">
          <path strokeLinecap="round" strokeLinejoin="round" d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1" />
        </svg>
        Keluar dari SEB
      </button>
      <p className="mt-2 text-center text-xs text-[var(--color-text-muted)]">Butuh Kode Keluar SEB dari pengawas.</p>
      <SebEmergencyExit lobby />
    </>
  );
}
