/* eslint-disable @next/next/no-img-element */
import type { Metadata } from "next";
import Link from "next/link";
import FloatingThemeToggle from "@/components/ui/floating-theme-toggle";
import { Alert } from "@/components/ui/error-state";
import ForgotForm from "./forgot-form";

export const metadata: Metadata = {
  title: "Lupa Password — Ujian CBT",
  description: "Atur ulang password akun admin/guru Ujian CBT.",
};

export default async function ForgotPasswordPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const { error } = await searchParams;

  return (
    <main className="surface-mesh flex flex-1 flex-col items-center justify-center px-4 py-12">
      <FloatingThemeToggle />
      <div className="w-full max-w-sm">
        <div className="overflow-hidden rounded-[var(--radius-xl)] border border-[var(--color-border)] bg-[var(--color-surface-light)] shadow-token-lg">
          <div className="bg-gradient-brand px-8 py-7 text-center text-white">
            <img src="/logo-mark.png" alt="Ujian CBT" className="mx-auto mb-3 h-14 w-auto object-contain brightness-0 invert" />
            <h1 className="text-xl font-bold tracking-tight">Lupa Password</h1>
            <p className="mt-1 text-sm text-white/85">Kami kirim tautan reset ke email Anda</p>
          </div>
          <div className="space-y-5 p-8">
            {error === "expired" && (
              <Alert variant="warning">Tautan reset tidak valid atau sudah kedaluwarsa. Silakan minta tautan baru.</Alert>
            )}
            <ForgotForm />
            <p className="text-center text-sm text-[var(--color-text-muted)]">
              Ingat password Anda?{" "}
              <Link href="/login" className="font-semibold text-[var(--color-accent-fg)] transition-colors hover:underline">
                Kembali masuk
              </Link>
            </p>
          </div>
        </div>
      </div>
    </main>
  );
}
