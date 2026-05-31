/* eslint-disable @next/next/no-img-element */
import Link from "next/link";
import Button from "@/components/ui/button";
import FloatingThemeToggle from "@/components/ui/floating-theme-toggle";

export default function HomePage() {
  return (
    <main className="flex flex-1 flex-col items-center justify-center px-4 text-center">
      <FloatingThemeToggle />
      {/* Header */}
      <div className="mb-8 flex flex-col items-center">
        <img src="/logo.png" alt="Sekolah Rakyat" className="mb-6 h-32 sm:h-40 md:h-48 w-auto object-contain drop-shadow-sm transition-all" />
        <h1 className="text-4xl font-bold tracking-tight sm:text-5xl">
          Portal Ujian CBT
        </h1>
        <p className="mt-2 text-lg text-[var(--color-text-muted)]">
          SRMA 14 Bandung Barat
        </p>
      </div>

      {/* Entry Points */}
      <div className="flex flex-col items-center gap-4 sm:flex-row sm:justify-center">
        <Link href="/exam">
          <Button size="lg" className="min-w-[200px]">
            Masuk Ujian (Siswa)
          </Button>
        </Link>
        <Link href="/login">
          <Button variant="secondary" size="lg" className="min-w-[200px]">
            Login Admin / Guru
          </Button>
        </Link>
      </div>

      {/* Footer note */}
      <p className="mt-12 text-xs text-[var(--color-text-muted)]">
        Gunakan Safe Exam Browser untuk mengakses ujian.
      </p>
    </main>
  );
}
