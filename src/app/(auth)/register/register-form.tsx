"use client";

import { useState } from "react";
import Link from "next/link";

export default function RegisterTeacherForm() {
  const [isSubmitted, setIsSubmitted] = useState(false);

  if (isSubmitted) {
    return (
      <div className="rounded-lg border border-emerald-500/30 bg-emerald-500/10 p-5">
        <p className="text-sm font-semibold text-emerald-300">
          Form registrasi sudah siap untuk alur approval.
        </p>
        <p className="mt-2 text-sm leading-relaxed text-[var(--color-text-muted)]">
          Pada Phase 3, data ini akan dikirim ke server untuk membuat akun guru
          berstatus pending dan menunggu persetujuan admin.
        </p>
        <div className="mt-5 flex flex-col gap-3 sm:flex-row">
          <button
            type="button"
            onClick={() => setIsSubmitted(false)}
            className="rounded-lg border border-[var(--color-border)] px-4 py-2.5 text-sm font-semibold text-[var(--color-text)] transition-colors hover:bg-[var(--color-surface-hover)]"
          >
            Isi Lagi
          </button>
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
      className="space-y-5"
      onSubmit={(event) => {
        event.preventDefault();
        setIsSubmitted(true);
      }}
    >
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
        className="w-full rounded-lg bg-[var(--color-primary)] px-4 py-3 text-sm font-semibold text-white transition-colors hover:bg-[var(--color-primary-light)]"
      >
        Ajukan Registrasi Guru
      </button>
    </form>
  );
}
