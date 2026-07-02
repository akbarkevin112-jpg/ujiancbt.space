/* eslint-disable @next/next/no-img-element */
import Link from "next/link";
import FloatingThemeToggle from "@/components/ui/floating-theme-toggle";
import { LEGAL, LEGAL_LINKS, waLink } from "@/lib/legal";

export default function LegalLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="surface-mesh flex min-h-screen flex-col">
      <FloatingThemeToggle />

      {/* Header */}
      <header className="sticky top-0 z-30 border-b border-[var(--color-border)] bg-[var(--color-surface)]/85 backdrop-blur-sm">
        <div className="mx-auto flex h-16 max-w-4xl items-center justify-between px-4">
          <Link href="/" className="flex items-center gap-2.5">
            <img src="/logo-mark.png" alt={LEGAL.brand} className="app-logo h-9 w-auto object-contain" />
            <span className="text-sm font-bold">{LEGAL.brand}</span>
          </Link>
          <nav className="flex items-center gap-4 text-sm font-semibold">
            <Link href="/" className="text-[var(--color-text-muted)] transition-colors hover:text-[var(--color-text)]">Beranda</Link>
            <Link href="/login" className="text-[var(--color-accent-fg)] hover:underline">Masuk</Link>
          </nav>
        </div>
      </header>

      {/* Konten */}
      <main className="mx-auto w-full max-w-3xl flex-1 px-4 py-10 sm:py-14">{children}</main>

      {/* Footer */}
      <footer className="border-t border-[var(--color-border)] bg-[var(--color-surface)]">
        <div className="mx-auto max-w-4xl px-4 py-10">
          <div className="grid gap-8 sm:grid-cols-2">
            <div>
              <div className="flex items-center gap-2.5">
                <img src="/logo-mark.png" alt={LEGAL.brand} className="app-logo h-8 w-auto object-contain" />
                <span className="text-sm font-bold">{LEGAL.brand}</span>
              </div>
              <p className="mt-3 text-sm leading-relaxed text-[var(--color-text-muted)]">
                Portal ujian berbasis komputer (CBT) untuk sekolah &amp; guru. Dioperasikan oleh <b>{LEGAL.operator}</b>.
              </p>
              <div className="mt-4 space-y-1 text-sm text-[var(--color-text-muted)]">
                <p>Email: <a href={`mailto:${LEGAL.email}`} className="font-medium text-[var(--color-accent-fg)] hover:underline">{LEGAL.email}</a></p>
                <p>WhatsApp: <a href={waLink()} target="_blank" rel="noopener noreferrer" className="font-medium text-[var(--color-accent-fg)] hover:underline">{LEGAL.phone}</a></p>
                <p>Alamat: {LEGAL.address}</p>
              </div>
            </div>
            <div className="sm:text-right">
              <p className="text-xs font-semibold uppercase tracking-wider text-[var(--color-text-muted)]">Legal</p>
              <ul className="mt-3 space-y-2 text-sm">
                {LEGAL_LINKS.map((l) => (
                  <li key={l.href}>
                    <Link href={l.href} className="text-[var(--color-text-muted)] transition-colors hover:text-[var(--color-text)]">{l.label}</Link>
                  </li>
                ))}
              </ul>
            </div>
          </div>
          <p className="mt-8 border-t border-[var(--color-border)] pt-6 text-center text-xs text-[var(--color-text-muted)]">
            © {LEGAL.brand} · {LEGAL.domain}. Seluruh hak cipta dilindungi.
          </p>
        </div>
      </footer>
    </div>
  );
}
