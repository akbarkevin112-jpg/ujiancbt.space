/* eslint-disable @next/next/no-img-element */
import type { Metadata } from "next";
import Link from "next/link";
import LoginForm from "./login-form";
import FloatingThemeToggle from "@/components/ui/floating-theme-toggle";

export const metadata: Metadata = {
  title: "Login — Portal Ujian CBT",
  description: "Halaman login untuk admin dan guru Portal Ujian CBT SRMA 14 Bandung Barat.",
};

export default function LoginPage() {
  return (
    <main className="flex flex-1 flex-col items-center justify-center px-4">
      <FloatingThemeToggle />
      <div className="w-full max-w-sm space-y-8">
        {/* Header */}
        <div className="text-center flex flex-col items-center">
          <img src="/logo.png" alt="Sekolah Rakyat" className="mb-6 h-28 sm:h-32 w-auto object-contain drop-shadow-sm transition-all" />
          <h1 className="text-2xl font-bold tracking-tight">
            Login Admin / Guru
          </h1>
          <p className="mt-2 text-sm text-[var(--color-text-muted)]">
            Portal Ujian CBT — SRMA 14 Bandung Barat
          </p>
        </div>

        {/* Form */}
        <LoginForm />

        <p className="text-center text-sm text-[var(--color-text-muted)]">
          Belum punya akun guru?{" "}
          <Link
            href="/register"
            className="font-semibold text-[var(--color-primary-light)] transition-colors hover:text-[var(--color-text)]"
          >
            Daftar sebagai guru
          </Link>
        </p>

        {/* Back link */}
        <p className="text-center text-sm text-[var(--color-text-muted)]">
          <Link
            href="/"
            className="transition-colors hover:text-[var(--color-text)]"
          >
            ← Kembali ke beranda
          </Link>
        </p>
      </div>
    </main>
  );
}
