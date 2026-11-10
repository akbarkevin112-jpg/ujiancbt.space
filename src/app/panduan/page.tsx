import type { Metadata } from "next";
import Link from "next/link";
import MarketingNav from "@/components/marketing/MarketingNav";
import TutorialCard from "@/components/tutorial/TutorialCard";
import { LEGAL, waLink } from "@/lib/legal";
import { TUTORIAL_GROUPS, tutorialsInGroup } from "@/lib/tutorials";

export const metadata: Metadata = {
  title: "Video Panduan — Ujian CBT",
  description: "Belajar memakai Ujian CBT lewat video singkat untuk guru, siswa, pengawas, dan admin sekolah.",
};

export default function PanduanPage() {
  return (
    <div className="flex min-h-screen flex-col">
      <MarketingNav />

      <main className="flex-1">
        <section className="surface-mesh">
          <div className="mx-auto max-w-4xl px-4 py-14 text-center sm:py-20">
            <p className="text-xs font-semibold uppercase tracking-wider text-[var(--color-accent-fg)]">Belajar sendiri</p>
            <h1 className="mt-3 text-3xl font-bold tracking-tight sm:text-5xl">Video Panduan</h1>
            <p className="mx-auto mt-4 max-w-2xl text-[var(--color-text-muted)]">
              Video singkat, rata-rata kurang dari dua menit. Pilih sesuai peran Anda, lalu ikuti langkahnya.
            </p>
            <div className="mt-6 flex flex-wrap items-center justify-center gap-2">
              {TUTORIAL_GROUPS.map((group) => (
                <a
                  key={group.id}
                  href={`#${group.id}`}
                  className="rounded-full border border-[var(--color-border)] bg-[var(--color-surface-light)] px-3.5 py-1.5 text-sm font-medium transition-colors hover:border-[var(--color-primary-light)]"
                >
                  {group.label}
                </a>
              ))}
            </div>
          </div>
        </section>

        <div className="mx-auto max-w-6xl space-y-14 px-4 py-14">
          {TUTORIAL_GROUPS.map((group) => (
            <section key={group.id} id={group.id} className="scroll-mt-24">
              <h2 className="text-2xl font-bold tracking-tight">{group.label}</h2>
              <p className="mt-1 text-sm text-[var(--color-text-muted)]">{group.description}</p>
              <div className="mt-5 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
                {tutorialsInGroup(group.id).map((tutorial) => (
                  <TutorialCard key={tutorial.id} tutorial={tutorial} />
                ))}
              </div>
            </section>
          ))}
        </div>

        <section className="mx-auto max-w-4xl px-4 pb-16">
          <div className="rounded-[var(--radius-xl)] border border-[var(--color-border)] bg-[var(--color-surface-light)] p-6 text-center">
            <h2 className="text-lg font-bold">Masih ada yang membingungkan?</h2>
            <p className="mt-1 text-sm text-[var(--color-text-muted)]">Tanyakan langsung lewat WhatsApp, kami bantu sampai ujian Anda berjalan.</p>
            <a href={waLink()} target="_blank" rel="noopener noreferrer" className="mt-4 inline-flex rounded-[var(--radius-lg)] bg-gradient-brand px-5 py-2 text-sm font-semibold text-white">
              Hubungi {LEGAL.brand}
            </a>
          </div>
        </section>
      </main>

      <footer className="border-t border-[var(--color-border)] bg-[var(--color-surface)]">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-center gap-x-5 gap-y-2 px-4 py-6 text-sm text-[var(--color-text-muted)]">
          <Link href="/" className="hover:text-[var(--color-text)]">Beranda</Link>
          <Link href="/faq" className="hover:text-[var(--color-text)]">FAQ</Link>
          <Link href="/kontak" className="hover:text-[var(--color-text)]">Kontak</Link>
          <Link href="/login" className="hover:text-[var(--color-text)]">Masuk</Link>
        </div>
      </footer>
    </div>
  );
}
