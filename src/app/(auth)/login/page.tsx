/* eslint-disable @next/next/no-img-element */
import type { Metadata } from "next";
import Link from "next/link";
import LoginForm from "./login-form";
import VerifyNotice from "./verify-notice";
import FloatingThemeToggle from "@/components/ui/floating-theme-toggle";
import GoogleAuthButton from "@/components/auth/GoogleAuthButton";
import { Alert } from "@/components/ui/error-state";

export const metadata: Metadata = {
  title: "Login — Ujian CBT",
  description: "Halaman login untuk admin dan guru Ujian CBT.",
};

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ reset?: string; sesi?: string }>;
}) {
  const { reset, sesi } = await searchParams;
  return (
    <main className="surface-mesh flex flex-1 flex-col items-center justify-center px-4 py-12">
      <FloatingThemeToggle />
      <div className="w-full max-w-sm">
        <div className="overflow-hidden rounded-[var(--radius-xl)] border border-[var(--color-border)] bg-[var(--color-surface-light)] shadow-token-lg">
          {/* Gradient header */}
          <div className="bg-gradient-brand px-8 py-8 text-center text-white">
            <img
              src="/logo.png"
              alt="Ujian CBT"
              className="mx-auto mb-4 h-20 w-auto object-contain brightness-0 invert transition-all sm:h-24"
            />
            <h1 className="text-xl font-bold tracking-tight">Login Admin / Guru</h1>
            <p className="mt-1 text-sm text-white/80">Ujian CBT</p>
          </div>

          {/* Form body */}
          <div className="space-y-6 p-8">
            {reset === "success" && (
              <Alert variant="success">Password berhasil diubah. Silakan masuk dengan password baru Anda.</Alert>
            )}
            {sesi === "berakhir" && (
              <Alert variant="info">
                Anda sudah keluar dari perangkat ini karena akun dipakai masuk di perangkat lain, kata sandi
                diganti, atau perangkat ini dikeluarkan dari halaman Akun Saya. Silakan masuk lagi.
              </Alert>
            )}
            <VerifyNotice />

            <LoginForm />

            <div className="text-right">
              <Link
                href="/forgot-password"
                className="text-sm font-semibold text-[var(--color-accent-fg)] transition-colors hover:underline"
              >
                Lupa password?
              </Link>
            </div>

            <div className="flex items-center gap-3">
              <span className="h-px flex-1 bg-[var(--color-border)]" />
              <span className="text-xs font-medium text-[var(--color-text-muted)]">atau</span>
              <span className="h-px flex-1 bg-[var(--color-border)]" />
            </div>

            <GoogleAuthButton label="Masuk dengan Google" />

            <p className="text-center text-sm text-[var(--color-text-muted)]">
              Sekolah belum terdaftar?{" "}
              <Link
                href="/register"
                className="font-semibold text-[var(--color-accent-fg)] transition-colors hover:underline"
              >
                Daftarkan sekolah
              </Link>
            </p>
          </div>
        </div>

        <p className="mt-6 text-center text-sm text-[var(--color-text-muted)]">
          <Link href="/" className="transition-colors hover:text-[var(--color-text)]">
            ← Kembali ke beranda
          </Link>
        </p>
      </div>
    </main>
  );
}
