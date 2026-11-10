/* eslint-disable @next/next/no-img-element */
"use client";

import { useState } from "react";
import Link from "next/link";
import ThemeToggle from "@/components/ui/theme-toggle";
import CtaButton from "@/components/marketing/CtaButton";

const LINKS = [
  { href: "/#fitur", label: "Fitur" },
  { href: "/#cara-kerja", label: "Cara Kerja" },
  { href: "/#harga", label: "Harga" },
  { href: "/panduan", label: "Panduan" },
  { href: "/#faq", label: "FAQ" },
  { href: "/#kontak", label: "Kontak" },
];

export default function MarketingNav() {
  const [open, setOpen] = useState(false);
  return (
    <header className="sticky top-0 z-40 border-b border-[var(--color-border)] bg-[var(--color-background)]/80 backdrop-blur-md">
      <nav className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3">
        <Link href="/" className="flex items-center gap-2">
          <img src="/logo-mark.png" alt="Ujian CBT" className="app-logo h-9 w-auto object-contain" />
          <span className="font-display text-sm font-bold">Ujian CBT</span>
        </Link>

        <div className="hidden items-center gap-6 md:flex">
          {LINKS.map((l) => (
            <a key={l.href} href={l.href} className="text-sm font-medium text-[var(--color-text-muted)] transition-colors hover:text-[var(--color-text)]">
              {l.label}
            </a>
          ))}
        </div>

        <div className="flex items-center gap-2">
          <ThemeToggle />
          <Link href="/login" prefetch={false} className="hidden sm:block">
            <CtaButton variant="secondary">Masuk</CtaButton>
          </Link>
          <Link href="/register" prefetch={false} className="hidden sm:block">
            <CtaButton>Coba Gratis</CtaButton>
          </Link>
          <button
            onClick={() => setOpen((v) => !v)}
            aria-label="Menu"
            className="rounded-md p-2 text-[var(--color-text-muted)] hover:bg-[var(--color-surface-light)] md:hidden"
          >
            <svg viewBox="0 0 20 20" fill="currentColor" className="h-5 w-5">
              <path fillRule="evenodd" d="M2 4.75A.75.75 0 012.75 4h14.5a.75.75 0 010 1.5H2.75A.75.75 0 012 4.75zM2 10a.75.75 0 01.75-.75h14.5a.75.75 0 010 1.5H2.75A.75.75 0 012 10zm0 5.25a.75.75 0 01.75-.75h14.5a.75.75 0 010 1.5H2.75a.75.75 0 01-.75-.75z" clipRule="evenodd" />
            </svg>
          </button>
        </div>
      </nav>

      {open && (
        <div className="border-t border-[var(--color-border)] bg-[var(--color-surface)] px-4 py-3 md:hidden">
          <div className="flex flex-col gap-1">
            {LINKS.map((l) => (
              <a key={l.href} href={l.href} onClick={() => setOpen(false)} className="rounded-md px-2 py-2 text-sm font-medium text-[var(--color-text-muted)] hover:bg-[var(--color-surface-light)] hover:text-[var(--color-text)]">
                {l.label}
              </a>
            ))}
            <div className="mt-2 flex gap-2">
              <Link href="/login" prefetch={false} className="flex-1"><CtaButton variant="secondary" className="w-full">Masuk</CtaButton></Link>
              <Link href="/register" prefetch={false} className="flex-1"><CtaButton className="w-full">Coba Gratis</CtaButton></Link>
            </div>
          </div>
        </div>
      )}
    </header>
  );
}
