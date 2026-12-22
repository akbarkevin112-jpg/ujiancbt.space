/* eslint-disable @next/next/no-img-element */
import Link from "next/link";
import Wordmark from "@/components/marketing/Wordmark";
import { CONTACT } from "@/lib/marketing";

/** Footer halaman publik (landing, panduan). */
export default function SiteFooter() {
  return (
    <footer className="border-t border-[var(--color-border)] bg-[var(--color-surface)] px-5 py-9 sm:px-8">
      <div className="mx-auto flex max-w-[1240px] flex-wrap items-center justify-between gap-5">
        <div className="flex items-center gap-2.5">
          <img src="/logo-mark.png" alt="" className="app-logo h-7 w-7 object-contain" />
          <Wordmark className="text-[17px]" />
        </div>
        <nav aria-label="Tautan bawah" className="flex flex-wrap gap-x-5 gap-y-2 text-[15px] text-[var(--color-text-muted)]">
          <Link href="/#harga" className="hover:text-[var(--color-text)]">Harga</Link>
          <Link href="/panduan" className="hover:text-[var(--color-text)]">Video panduan</Link>
          <Link href="/faq" className="hover:text-[var(--color-text)]">FAQ</Link>
          <Link href="/syarat-ketentuan" className="hover:text-[var(--color-text)]">Syarat &amp; Ketentuan</Link>
          <Link href="/kebijakan-privasi" className="hover:text-[var(--color-text)]">Privasi</Link>
          <Link href="/refund-policy" className="hover:text-[var(--color-text)]">Refund</Link>
          <Link href="/kontak" className="hover:text-[var(--color-text)]">Kontak</Link>
          <Link href="/login" className="hover:text-[var(--color-text)]">Masuk</Link>
        </nav>
        <span className="text-sm text-[var(--color-text-muted)]">
          {CONTACT.email} · © {new Date().getFullYear()}
        </span>
      </div>
    </footer>
  );
}
