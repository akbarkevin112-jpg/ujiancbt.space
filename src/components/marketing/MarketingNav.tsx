/* eslint-disable @next/next/no-img-element */
"use client";

import { useState } from "react";
import Link from "next/link";
import ThemeToggle from "@/components/ui/theme-toggle";
import Icon from "@/components/ui/icon";
import Wordmark from "@/components/marketing/Wordmark";

const LINKS = [
  { href: "/#cara-kerja", label: "Cara kerja" },
  { href: "/#fitur", label: "Fitur" },
  { href: "/#harga", label: "Harga" },
  { href: "/panduan", label: "Video panduan" },
  { href: "/#faq", label: "FAQ" },
];

export default function MarketingNav() {
  const [open, setOpen] = useState(false);
  return (
    <header className="sticky top-0 z-40 border-b border-[var(--color-border)] bg-[var(--color-surface)]/95 backdrop-blur">
      <nav aria-label="Menu utama" className="mx-auto flex h-[68px] max-w-[1240px] items-center justify-between gap-6 px-5 sm:px-8">
        <Link href="/" className="flex items-center gap-2.5">
          <img src="/logo-mark.png" alt="" className="app-logo h-9 w-9 object-contain" />
          <Wordmark className="text-[20px]" />
        </Link>

        <div className="hidden items-center gap-8 text-[15px] lg:flex">
          {LINKS.map((l) => (
            <a key={l.href} href={l.href} className="hover:text-[var(--color-primary-light)]">
              {l.label}
            </a>
          ))}
        </div>

        <div className="flex items-center gap-3 sm:gap-5">
          <ThemeToggle />
          <Link href="/login" prefetch={false} className="hidden text-[15px] hover:text-[var(--color-primary-light)] sm:block">
            Masuk
          </Link>
          <Link
            href="/register"
            prefetch={false}
            className="hidden h-10 items-center rounded-[var(--radius-md)] bg-[var(--color-primary)] px-4 text-[15px] font-medium text-white hover:bg-[var(--color-primary-light)] sm:inline-flex"
          >
            Daftar sekarang
          </Link>
          <button
            type="button"
            onClick={() => setOpen((v) => !v)}
            aria-label="Menu"
            aria-expanded={open}
            className="rounded-[var(--radius-md)] p-2 text-[var(--color-text-muted)] hover:bg-[var(--color-surface-hover)] lg:hidden"
          >
            <Icon name={open ? "x" : "menu"} size={20} />
          </button>
        </div>
      </nav>

      {open && (
        <div className="border-t border-[var(--color-border)] bg-[var(--color-surface)] px-5 py-3 lg:hidden">
          <div className="flex flex-col">
            {LINKS.map((l) => (
              <a
                key={l.href}
                href={l.href}
                onClick={() => setOpen(false)}
                className="border-b border-[var(--color-border)] py-3 text-[15px] last:border-b-0"
              >
                {l.label}
              </a>
            ))}
            <div className="mt-3 flex gap-2 sm:hidden">
              <Link
                href="/login"
                prefetch={false}
                className="flex h-10 flex-1 items-center justify-center rounded-[var(--radius-md)] border border-[var(--color-border-light)] text-[15px] font-medium"
              >
                Masuk
              </Link>
              <Link
                href="/register"
                prefetch={false}
                className="flex h-10 flex-1 items-center justify-center rounded-[var(--radius-md)] bg-[var(--color-primary)] text-[15px] font-medium text-white"
              >
                Daftar sekarang
              </Link>
            </div>
          </div>
        </div>
      )}
    </header>
  );
}
