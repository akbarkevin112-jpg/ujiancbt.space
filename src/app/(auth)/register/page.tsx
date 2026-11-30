/* eslint-disable @next/next/no-img-element */
import type { Metadata } from "next";
import Link from "next/link";
import FloatingThemeToggle from "@/components/ui/floating-theme-toggle";
import RegisterSchoolForm from "./register-form";
import RegisterSoloTeacherForm from "./register-solo-form";
import GoogleAuthButton from "@/components/auth/GoogleAuthButton";

export const metadata: Metadata = {
  title: "Daftar — Ujian CBT",
  description: "Daftarkan sekolah Anda atau buat akun guru mandiri dan mulai ujian CBT gratis.",
};

const schoolBenefits = [
  { title: "Ruang sekolah sendiri", desc: "Data sekolah Anda terisolasi total dari sekolah lain." },
  { title: "Langsung paket Gratis", desc: "Gratis selamanya (maks 20 peserta bersamaan). Upgrade kapan saja." },
  { title: "Langsung jadi admin", desc: "Anda mengelola ujian, soal, guru, dan hasil sekolah Anda." },
];

const soloBenefits = [
  { title: "Ruang milik Anda sendiri", desc: "Tanpa perlu sekolah/admin. Anda pemilik penuh data ujian Anda." },
  { title: "Langsung akun Gratis", desc: "Mulai gratis, upgrade ke paket Guru (Rp49rb/bulan) kapan saja." },
  { title: "Cocok untuk guru individu", desc: "Bimbel, les privat, atau guru yang ingin pakai mandiri." },
];

export default async function RegisterPage({
  searchParams,
}: {
  searchParams: Promise<{ tipe?: string }>;
}) {
  const sp = await searchParams;
  const isSolo = sp.tipe === "guru";
  const benefits = isSolo ? soloBenefits : schoolBenefits;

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
              <p className="mt-6 text-xs font-semibold uppercase tracking-wider text-[var(--color-accent-fg)]">
                {isSolo ? "Daftar Guru Mandiri" : "Daftar Sekolah"}
              </p>
              <h1 className="mt-2 text-3xl font-bold tracking-tight sm:text-4xl">
                {isSolo ? "Mulai ujian CBT untuk Anda sendiri" : "Mulai ujian CBT untuk sekolah Anda"}
              </h1>
              <p className="mt-4 max-w-xl text-sm leading-6 text-[var(--color-text-muted)]">
                {isSolo
                  ? "Gratis untuk memulai. Buat akun guru mandiri, langsung dapat ruang ujian milik Anda sendiri."
                  : "Gratis untuk memulai. Buat akun admin, langsung dapat ruang sekolah sendiri yang aman dan terisolasi."}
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
          {/* Pemilih tipe pendaftaran */}
          <div className="mb-6 grid grid-cols-2 gap-1 rounded-[var(--radius-lg)] border border-[var(--color-border)] bg-[var(--color-surface-light)] p-1">
            <Link
              href="/register"
              className={`rounded-md px-3 py-2 text-center text-sm font-semibold transition-colors ${
                !isSolo ? "bg-[var(--color-surface)] text-[var(--color-text)] shadow-token-sm" : "text-[var(--color-text-muted)] hover:text-[var(--color-text)]"
              }`}
            >
              🏫 Sekolah
            </Link>
            <Link
              href="/register?tipe=guru"
              className={`rounded-md px-3 py-2 text-center text-sm font-semibold transition-colors ${
                isSolo ? "bg-[var(--color-surface)] text-[var(--color-text)] shadow-token-sm" : "text-[var(--color-text-muted)] hover:text-[var(--color-text)]"
              }`}
            >
              🧑‍🏫 Guru Mandiri
            </Link>
          </div>

          <div className="mb-6 border-b border-[var(--color-border)] pb-5">
            <h2 className="text-xl font-bold">{isSolo ? "Buat akun guru mandiri" : "Buat akun sekolah"}</h2>
            <p className="mt-1 text-sm leading-6 text-[var(--color-text-muted)]">
              Sudah punya akun? <Link href="/login" className="font-semibold text-[var(--color-accent-fg)] hover:underline">Masuk di sini</Link>.{" "}
              {isSolo
                ? "Guru di bawah sekolah bergabung lewat undangan admin."
                : "Guru bergabung lewat undangan dari admin sekolahnya."}
            </p>
          </div>

          {isSolo ? (
            <>
              <div className="mb-5">
                <GoogleAuthButton label="Daftar dengan Google" soloIntent />
                <div className="mt-5 flex items-center gap-3">
                  <span className="h-px flex-1 bg-[var(--color-border)]" />
                  <span className="text-xs font-medium text-[var(--color-text-muted)]">atau isi formulir</span>
                  <span className="h-px flex-1 bg-[var(--color-border)]" />
                </div>
              </div>
              <RegisterSoloTeacherForm />
            </>
          ) : (
            <>
              <div className="mb-5">
                <GoogleAuthButton label="Daftar dengan Google" />
                <div className="mt-5 flex items-center gap-3">
                  <span className="h-px flex-1 bg-[var(--color-border)]" />
                  <span className="text-xs font-medium text-[var(--color-text-muted)]">atau isi formulir</span>
                  <span className="h-px flex-1 bg-[var(--color-border)]" />
                </div>
              </div>
              <RegisterSchoolForm />
            </>
          )}
        </section>
      </div>
    </main>
  );
}
