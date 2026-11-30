/* eslint-disable @next/next/no-img-element */
import type { Metadata } from "next";
import Link from "next/link";
import FloatingThemeToggle from "@/components/ui/floating-theme-toggle";
import Button from "@/components/ui/button";

export const metadata: Metadata = {
  title: "Email Terverifikasi — Ujian CBT",
  description: "Email kamu berhasil diverifikasi. Silakan masuk untuk mulai.",
};

const steps = [
  { title: "Masuk ke akun", desc: "Login pakai email & password yang kamu daftarkan." },
  { title: "Lengkapi data", desc: "Sekolah: kelola guru & roster. Guru mandiri: siapkan roster peserta." },
  { title: "Buat ujian pertama", desc: "Susun soal atau import, bagikan token, lalu pantau langsung." },
];

export default function EmailVerifiedPage() {
  return (
    <main className="surface-mesh flex flex-1 flex-col items-center justify-center px-4 py-12">
      <FloatingThemeToggle />
      <div className="w-full max-w-md">
        <div className="overflow-hidden rounded-[var(--radius-xl)] border border-[var(--color-border)] bg-[var(--color-surface-light)] shadow-token-lg">
          {/* Header sukses */}
          <div className="bg-gradient-brand px-8 py-8 text-center text-white">
            <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-white/20 backdrop-blur-sm">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.5} className="h-9 w-9">
                <path strokeLinecap="round" strokeLinejoin="round" d="M4.5 12.75l6 6 9-13.5" />
              </svg>
            </div>
            <h1 className="text-xl font-bold tracking-tight">Email berhasil diverifikasi! 🎉</h1>
            <p className="mt-1 text-sm text-white/80">Akunmu di Ujian CBT sudah aktif.</p>
          </div>

          {/* Isi + arahan */}
          <div className="space-y-6 p-8">
            <p className="text-center text-sm leading-relaxed text-[var(--color-text-muted)]">
              Terima kasih sudah memverifikasi email. Sekarang kamu bisa masuk dan mulai memakai Ujian CBT.
            </p>

            <ol className="space-y-3">
              {steps.map((s, i) => (
                <li key={s.title} className="flex gap-3 rounded-[var(--radius-lg)] border border-[var(--color-border)] bg-[var(--color-surface)] p-3">
                  <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-gradient-brand text-xs font-bold text-white">{i + 1}</span>
                  <span>
                    <span className="block text-sm font-semibold">{s.title}</span>
                    <span className="mt-0.5 block text-sm leading-5 text-[var(--color-text-muted)]">{s.desc}</span>
                  </span>
                </li>
              ))}
            </ol>

            <Link href="/login" className="block">
              <Button className="w-full">Masuk ke Akun</Button>
            </Link>

            <p className="text-center text-xs text-[var(--color-text-muted)]">
              Butuh bantuan? Hubungi tim kami via WhatsApp di{" "}
              <a href="https://wa.me/62881036391654" target="_blank" rel="noopener noreferrer" className="font-semibold text-[var(--color-accent-fg)] hover:underline">
                0881-0363-91654
              </a>
              .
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
