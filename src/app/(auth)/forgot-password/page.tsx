import type { Metadata } from "next";
import Link from "next/link";
import AuthShell from "@/components/auth/AuthShell";
import { Alert } from "@/components/ui/error-state";
import ForgotForm from "./forgot-form";

export const metadata: Metadata = {
  title: "Lupa Kata Sandi — Ujian CBT",
  description: "Atur ulang kata sandi akun admin/guru Ujian CBT.",
};

export default async function ForgotPasswordPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const { error } = await searchParams;

  return (
    <AuthShell title="Lupa kata sandi" subtitle="Kami kirim tautan untuk mengatur ulang kata sandi ke email Anda.">
      {error === "expired" && (
        <Alert variant="warning">Tautan atur ulang tidak valid atau sudah kedaluwarsa. Silakan minta tautan baru.</Alert>
      )}
      <ForgotForm />
      <p className="text-center text-sm text-[var(--color-text-muted)]">
        Ingat kata sandi Anda?{" "}
        <Link href="/login" className="font-semibold text-[var(--color-primary-light)] hover:underline">
          Kembali masuk
        </Link>
      </p>
    </AuthShell>
  );
}
