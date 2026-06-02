"use client";

import { useActionState } from "react";
import Link from "next/link";
import {
  registerTeacherAction,
  type AuthActionResult,
} from "@/app/(auth)/actions";

export default function RegisterTeacherForm() {
  const [state, formAction, isPending] = useActionState<
    AuthActionResult,
    FormData
  >(registerTeacherAction, {});

  if (state.success) {
    return (
      <div className="rounded-lg border border-[var(--color-success)]/30 bg-[var(--color-success-bg)] p-5">
        <p className="text-sm font-semibold text-[var(--color-success-fg)]">
          Pengajuan registrasi berhasil dikirim.
        </p>
        <p className="mt-2 text-sm leading-relaxed text-[var(--color-text-muted)]">
          {state.success}
        </p>
        <div className="mt-5 flex flex-col gap-3 sm:flex-row">
          <Link
            href="/login"
            className="rounded-lg bg-[var(--color-primary)] px-4 py-2.5 text-center text-sm font-semibold text-white transition-colors hover:bg-[var(--color-primary-light)]"
          >
            Kembali ke Login
          </Link>
        </div>
      </div>
    );
  }

  return (
    <form
      action={formAction}
      className="space-y-5"
    >
      {state.error && (
        <div className="rounded-lg border border-[var(--color-danger)]/30 bg-[var(--color-danger-bg)] px-4 py-3 text-sm text-[var(--color-danger-fg)]">
          {state.error}
        </div>
      )}

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-2 sm:col-span-2">
          <label htmlFor="full_name" className="block text-sm font-medium text-[var(--color-text-muted)]">
            Nama Lengkap
          </label>
          <input
            id="full_name"
            name="full_name"
            type="text"
            required
            minLength={2}
            maxLength={100}
            autoComplete="name"
            placeholder="Nama sesuai data sekolah"
            className="w-full rounded-lg border border-[var(--color-border)] bg-[var(--color-surface-light)] px-4 py-2.5 text-sm text-[var(--color-text)] outline-none transition-colors placeholder:text-[var(--color-text-muted)]/50 focus:border-[var(--color-primary-light)] focus:ring-1 focus:ring-[var(--color-primary-light)]"
          />
        </div>

        <div className="space-y-2">
          <label htmlFor="email" className="block text-sm font-medium text-[var(--color-text-muted)]">
            Email
          </label>
          <input
            id="email"
            name="email"
            type="email"
            required
            autoComplete="email"
            placeholder="guru@sekolah.sch.id"
            className="w-full rounded-lg border border-[var(--color-border)] bg-[var(--color-surface-light)] px-4 py-2.5 text-sm text-[var(--color-text)] outline-none transition-colors placeholder:text-[var(--color-text-muted)]/50 focus:border-[var(--color-primary-light)] focus:ring-1 focus:ring-[var(--color-primary-light)]"
          />
        </div>

        <div className="space-y-2">
          <label htmlFor="phone" className="block text-sm font-medium text-[var(--color-text-muted)]">
            Nomor Kontak
          </label>
          <input
            id="phone"
            name="phone"
            type="tel"
            required
            maxLength={30}
            autoComplete="tel"
            placeholder="08xxxxxxxxxx"
            className="w-full rounded-lg border border-[var(--color-border)] bg-[var(--color-surface-light)] px-4 py-2.5 text-sm text-[var(--color-text)] outline-none transition-colors placeholder:text-[var(--color-text-muted)]/50 focus:border-[var(--color-primary-light)] focus:ring-1 focus:ring-[var(--color-primary-light)]"
          />
        </div>

        <div className="space-y-2">
          <label htmlFor="institution" className="block text-sm font-medium text-[var(--color-text-muted)]">
            Sekolah / Instansi
          </label>
          <input
            id="institution"
            name="institution"
            type="text"
            required
            maxLength={120}
            placeholder="Nama sekolah"
            className="w-full rounded-lg border border-[var(--color-border)] bg-[var(--color-surface-light)] px-4 py-2.5 text-sm text-[var(--color-text)] outline-none transition-colors placeholder:text-[var(--color-text-muted)]/50 focus:border-[var(--color-primary-light)] focus:ring-1 focus:ring-[var(--color-primary-light)]"
          />
        </div>

        <div className="space-y-2">
          <label htmlFor="subject" className="block text-sm font-medium text-[var(--color-text-muted)]">
            Mapel / Bidang
          </label>
          <input
            id="subject"
            name="subject"
            type="text"
            required
            maxLength={80}
            placeholder="Contoh: Sejarah"
            className="w-full rounded-lg border border-[var(--color-border)] bg-[var(--color-surface-light)] px-4 py-2.5 text-sm text-[var(--color-text)] outline-none transition-colors placeholder:text-[var(--color-text-muted)]/50 focus:border-[var(--color-primary-light)] focus:ring-1 focus:ring-[var(--color-primary-light)]"
          />
        </div>

        <div className="space-y-2">
          <label htmlFor="password" className="block text-sm font-medium text-[var(--color-text-muted)]">
            Password
          </label>
          <input
            id="password"
            name="password"
            type="password"
            required
            minLength={8}
            autoComplete="new-password"
            placeholder="Minimal 8 karakter"
            className="w-full rounded-lg border border-[var(--color-border)] bg-[var(--color-surface-light)] px-4 py-2.5 text-sm text-[var(--color-text)] outline-none transition-colors placeholder:text-[var(--color-text-muted)]/50 focus:border-[var(--color-primary-light)] focus:ring-1 focus:ring-[var(--color-primary-light)]"
          />
        </div>

        <div className="space-y-2">
          <label htmlFor="confirm_password" className="block text-sm font-medium text-[var(--color-text-muted)]">
            Konfirmasi Password
          </label>
          <input
            id="confirm_password"
            name="confirm_password"
            type="password"
            required
            minLength={8}
            autoComplete="new-password"
            placeholder="Ulangi password"
            className="w-full rounded-lg border border-[var(--color-border)] bg-[var(--color-surface-light)] px-4 py-2.5 text-sm text-[var(--color-text)] outline-none transition-colors placeholder:text-[var(--color-text-muted)]/50 focus:border-[var(--color-primary-light)] focus:ring-1 focus:ring-[var(--color-primary-light)]"
          />
        </div>
      </div>

      <label className="flex gap-3 rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] p-3 text-sm text-[var(--color-text-muted)]">
        <input
          name="agreement"
          type="checkbox"
          required
          className="mt-0.5 h-4 w-4 rounded border-[var(--color-border)] accent-[var(--color-primary)]"
        />
        <span>
          Saya menyatakan data yang diisi benar dan memahami bahwa akun guru
          harus disetujui admin sebelum dapat digunakan.
        </span>
      </label>

      <button
        type="submit"
        disabled={isPending}
        className="w-full rounded-lg bg-[var(--color-primary)] px-4 py-3 text-sm font-semibold text-white transition-colors hover:bg-[var(--color-primary-light)] disabled:cursor-not-allowed disabled:opacity-50"
      >
        {isPending ? "Mengirim pengajuan..." : "Ajukan Registrasi Guru"}
      </button>
    </form>
  );
}
