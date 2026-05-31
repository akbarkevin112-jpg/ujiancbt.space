"use client";

import { useActionState } from "react";
import { studentLoginAction, type StudentActionResponse } from "@/app/(student)/actions";

export default function StudentLoginForm() {
  const [state, formAction, isPending] = useActionState<StudentActionResponse, FormData>(
    studentLoginAction,
    {}
  );

  return (
    <form action={formAction} className="space-y-4">
      {state.error && (
        <div className="rounded-lg border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-400">
          {state.error}
        </div>
      )}

      <div className="space-y-2">
        <label htmlFor="nama" className="block text-sm font-medium text-[var(--color-text-muted)]">
          Nama Lengkap <span className="text-red-400">*</span>
        </label>
        <input
          id="nama"
          name="nama"
          type="text"
          required
          autoComplete="name"
          placeholder="Masukkan nama lengkap"
          className="w-full rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] px-4 py-3 text-[var(--color-text)] outline-none transition-all placeholder:text-[var(--color-text-muted)]/50 focus:border-[var(--color-primary-light)] focus:ring-1 focus:ring-[var(--color-primary-light)]"
        />
      </div>

      <div className="space-y-2">
        <label htmlFor="kelas" className="block text-sm font-medium text-[var(--color-text-muted)]">
          Kelas <span className="text-red-400">*</span>
        </label>
        <input
          id="kelas"
          name="kelas"
          type="text"
          required
          placeholder="Contoh: XII IPA 1"
          className="w-full rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] px-4 py-3 text-[var(--color-text)] outline-none transition-all placeholder:text-[var(--color-text-muted)]/50 focus:border-[var(--color-primary-light)] focus:ring-1 focus:ring-[var(--color-primary-light)]"
        />
      </div>

      <div className="space-y-2">
        <label htmlFor="token" className="block text-sm font-medium text-[var(--color-text-muted)]">
          Token Ujian <span className="text-red-400">*</span>
        </label>
        <input
          id="token"
          name="token"
          type="text"
          required
          placeholder="Masukkan 6 digit token"
          className="w-full rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] px-4 py-3 font-mono font-bold uppercase text-[var(--color-text)] outline-none transition-all placeholder:font-sans placeholder:font-normal placeholder:normal-case placeholder:text-[var(--color-text-muted)]/50 focus:border-[var(--color-primary-light)] focus:ring-1 focus:ring-[var(--color-primary-light)]"
        />
      </div>

      <button
        type="submit"
        disabled={isPending}
        className="mt-6 w-full rounded-lg bg-[var(--color-primary)] px-4 py-3 font-bold text-white transition-all hover:bg-[var(--color-primary-light)] disabled:cursor-not-allowed disabled:opacity-70"
      >
        {isPending ? "Memproses..." : "Masuk Ujian"}
      </button>
    </form>
  );
}
