/* eslint-disable @next/next/no-img-element */
import type { Metadata } from "next";
import Link from "next/link";
import FloatingThemeToggle from "@/components/ui/floating-theme-toggle";
import RegisterSchoolForm from "./register-form";
import GoogleAuthButton from "@/components/auth/GoogleAuthButton";

export const metadata: Metadata = {
  title: "Daftarkan Sekolah — Portal Ujian CBT",
  description: "Daftarkan sekolah Anda dan mulai ujian CBT gratis. Trial Pro 3 hari.",
};

const benefits = [
  { title: "Ruang sekolah sendiri", desc: "Data sekolah Anda terisolasi total dari sekolah lain." },
  { title: "Trial Pro 3 hari", desc: "Coba semua fitur premium, lalu lanjut gratis (maks 50 peserta)." },
  { title: "Langsung jadi admin", desc: "Anda mengelola ujian, soal, guru, dan hasil sekolah Anda." },
];

export default function RegisterSchoolPage() {
  return (
    <main className="surface-mesh min-h-screen px-4 py-8 sm:py-10">
      <FloatingThemeToggle />
      <div className="mx-auto grid w-full max-w-6xl gap-6 lg:grid-cols-[0.9fr_1.1fr]">
        <section className="flex flex-col justify-between rounded-[var(--radius-xl)] border border-[var(--color-border)] bg-[var(--color-surface)] p-6 shadow-token-sm lg:p-8">
          <div>
            <Link href="/" className="inline-flex text-sm font-semibold text-[var(--color-accent-fg)] transition-colors hover:underline">
              ← Kembali ke beranda
            </Link>
            <div className="mt-8">
              <img src="/logo.png" alt="Ujian CBT" className="app-logo h-16 w-auto object-contain" />
              <p className="mt-6 text-xs font-semibold uppercase tracking-wider text-[var(--color-accent-fg)]">Daftar Sekolah</p>
              <h1 className="mt-2 text-3xl font-bold tracking-tight sm:text-4xl">Mulai ujian CBT untuk sekolah Anda</h1>
              <p className="mt-4 max-w-xl text-sm leading-6 text-[var(--color-text-muted)]">
                Gratis untuk memulai. Buat akun admin, langsung dapat ruang sekolah sendiri yang aman dan terisolasi.
              </p>
            </div>
          </div>
          <div className="mt-10 space-y-3">
            {benefits.map((b, i) => (
              <div key={b.title} className="flex gap-3 rounded-[var(--radius-lg)] border border-[var(--color-border)] bg-[var(--color-surface-light)] p-4">
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-gradient-brand text-sm font-bold text-white">{i + 1}</span>
                <span>
                  <span className="block text-sm font-semibold">{b.title}</span>
                  <span className="mt-1 block text-sm leading-5 text-[var(--color-text-muted)]">{b.desc}</span>
                </span>
              </div>
            ))}
          </div>
        </section>

        <section className="rounded-[var(--radius-xl)] border border-[var(--color-border)] bg-[var(--color-surface)] p-6 shadow-token-lg lg:p-8">
          <div className="mb-6 border-b border-[var(--color-border)] pb-5">
            <h2 className="text-xl font-bold">Buat akun sekolah</h2>
            <p className="mt-1 text-sm leading-6 text-[var(--color-text-muted)]">
              Sudah punya akun? <Link href="/login" className="font-semibold text-[var(--color-accent-fg)] hover:underline">Masuk di sini</Link>. Guru bergabung lewat undangan dari admin sekolahnya.
            </p>
          </div>
          <div className="mb-5">
            <GoogleAuthButton label="Daftar dengan Google" />
            <div className="mt-5 flex items-center gap-3">
              <span className="h-px flex-1 bg-[var(--color-border)]" />
              <span className="text-xs font-medium text-[var(--color-text-muted)]">atau isi formulir</span>
              <span className="h-px flex-1 bg-[var(--color-border)]" />
            </div>
          </div>
          <RegisterSchoolForm />
        </section>
      </div>
    </main>
  );
}
