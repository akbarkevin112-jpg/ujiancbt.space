/* eslint-disable @next/next/no-img-element */
import Image from "next/image";
import Link from "next/link";
import clsx from "clsx";
import FloatingThemeToggle from "@/components/ui/floating-theme-toggle";
import Wordmark from "@/components/marketing/Wordmark";

/**
 * Kerangka halaman masuk/daftar: panel navy dengan foto lab di kiri (layar lebar),
 * form di kanan. Di HP panel foto diganti baris logo kecil di atas form.
 */
export default function AuthShell({
  title,
  subtitle,
  wide = false,
  children,
}: {
  title: string;
  subtitle?: React.ReactNode;
  /** Form panjang (daftar) memakai kolom sedikit lebih lebar. */
  wide?: boolean;
  children: React.ReactNode;
}) {
  return (
    <div className="flex min-h-screen flex-1 bg-[var(--color-surface)]">
      <FloatingThemeToggle />

      <aside className="relative hidden min-h-screen flex-[1_1_560px] flex-col justify-end bg-[var(--color-nav)] lg:flex">
        <Image
          src="/foto/lab-ujian.webp"
          alt="Siswa mengerjakan ujian di lab komputer, pengawas berkeliling"
          fill
          priority
          sizes="50vw"
          className="object-cover object-[60%_30%]"
        />
        <div className="relative flex flex-col gap-[18px] bg-[var(--color-nav)] px-12 pb-10 pt-9 text-white">
          <Link href="/" className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-white">
              <img src="/logo-mark.png" alt="" className="h-[26px] w-[26px] object-contain" />
            </span>
            <Wordmark light className="text-[19px]" />
          </Link>
          <p className="max-w-[480px] text-[34px] font-semibold leading-[1.08]">
            Ujian sekolah tanpa celah nyontek. Nilai langsung jadi.
          </p>
          <p className="text-[15px] text-[#C7CEE8]">Dipakai banyak sekolah di Indonesia</p>
        </div>
      </aside>

      <main className="flex flex-[1_1_520px] items-center justify-center px-6 py-12">
        <div className={clsx("flex w-full flex-col gap-[18px]", wide ? "max-w-[460px]" : "max-w-[420px]")}>
          <Link href="/" className="mb-4 flex items-center gap-2.5 lg:hidden">
            <img src="/logo-mark.png" alt="" className="app-logo h-8 w-8 object-contain" />
            <Wordmark className="text-[18px]" />
          </Link>
          <div>
            <h1 className="text-[30px] font-bold leading-tight tracking-[-0.01em]">{title}</h1>
            {subtitle && <p className="mt-1.5 text-[15px] text-[var(--color-text-muted)]">{subtitle}</p>}
          </div>
          {children}
        </div>
      </main>
    </div>
  );
}

/** Garis pemisah "atau" di antara tombol Google dan form. */
export function AuthDivider({ label = "atau" }: { label?: string }) {
  return (
    <div className="flex items-center gap-3 text-[13px] text-[var(--color-text-muted)]">
      <span className="h-px flex-1 bg-[var(--color-border)]" />
      {label}
      <span className="h-px flex-1 bg-[var(--color-border)]" />
    </div>
  );
}
