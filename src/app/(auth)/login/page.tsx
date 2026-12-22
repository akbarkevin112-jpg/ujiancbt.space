import type { Metadata } from "next";
import Link from "next/link";
import LoginForm from "./login-form";
import VerifyNotice from "./verify-notice";
import GoogleAuthButton from "@/components/auth/GoogleAuthButton";
import AuthShell, { AuthDivider } from "@/components/auth/AuthShell";
import Icon from "@/components/ui/icon";
import { Alert } from "@/components/ui/error-state";

export const metadata: Metadata = {
  title: "Masuk — Ujian CBT",
  description: "Halaman masuk untuk admin sekolah dan guru Ujian CBT.",
};

const LINK = "font-semibold text-[var(--color-primary-light)] hover:underline";

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ reset?: string; sesi?: string }>;
}) {
  const { reset, sesi } = await searchParams;
  return (
    <AuthShell title="Masuk" subtitle="Untuk admin sekolah dan guru.">
      {reset === "success" && (
        <Alert variant="success">Kata sandi berhasil diubah. Silakan masuk dengan kata sandi baru.</Alert>
      )}
      {sesi === "berakhir" && (
        <Alert variant="info">
          Anda sudah keluar dari perangkat ini karena akun dipakai masuk di perangkat lain, kata sandi diganti, atau
          perangkat ini dikeluarkan dari halaman Akun Saya. Silakan masuk lagi.
        </Alert>
      )}
      <VerifyNotice />

      <GoogleAuthButton label="Masuk dengan Google" />
      <AuthDivider />
      <LoginForm />

      <p className="text-center text-sm text-[var(--color-text-muted)]">
        Belum punya akun?{" "}
        <Link href="/register" className={LINK}>
          Daftar
        </Link>
      </p>

      <Link
        href="/exam"
        className="mt-3 flex items-center justify-between gap-3 rounded-[var(--radius-lg)] border border-[var(--color-border)] bg-[var(--color-surface-hover)] px-4 py-3.5 hover:border-[var(--color-border-light)]"
      >
        <span>
          <span className="block font-semibold">Siswa?</span>
          <span className="block text-[13px] text-[var(--color-text-muted)]">Masuk ujian pakai token dari guru</span>
        </span>
        <Icon name="chevr" size={18} className="text-[var(--color-text-muted)]" />
      </Link>
    </AuthShell>
  );
}
