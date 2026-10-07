"use client";

import { useState } from "react";
import Link from "next/link";
import { PLANS, DURATIONS, formatRupiah, computePlanPrice, durationDiscount, schoolPlans, resolveGuruPlan, type PlanTier, type DurationOption } from "@/lib/marketing";
import Button from "@/components/ui/button";
import CustomMonthsPicker from "@/components/billing/CustomMonthsPicker";

export default function PricingSection({ plans = PLANS, durations = DURATIONS }: { plans?: PlanTier[]; durations?: DurationOption[] }) {
  const [durIdx, setDurIdx] = useState(Math.max(0, durations.length - 1)); // default durasi terpanjang (paling hemat)
  // null = pakai preset; angka = durasi custom pilihan pengunjung (mis. 2, 4, 5 bulan).
  const [customMonths, setCustomMonths] = useState<number | null>(null);
  const dur = durations[Math.min(durIdx, durations.length - 1)] ?? durations[0];
  const months = customMonths ?? dur.months;
  const customDiscount = customMonths != null ? durationDiscount(customMonths, durations) : 0;
  const schoolTiers = schoolPlans(plans);
  const guru = resolveGuruPlan(plans);
  const guruPrice = computePlanPrice(guru.monthly, months, durations).perMonth;

  return (
    <section id="harga" className="mx-auto max-w-6xl px-4 py-20">
      <div className="text-center">
        <p className="text-xs font-semibold uppercase tracking-wider text-[var(--color-accent-fg)]">Paket & Harga</p>
        <h2 className="mt-2 text-3xl font-bold tracking-tight sm:text-4xl">Pilih paket yang pas untuk sekolah Anda</h2>
        <p className="mx-auto mt-3 max-w-2xl text-[var(--color-text-muted)]">
          Berlangganan prabayar. Semakin panjang durasi, semakin hemat per bulan. Harga belum termasuk pajak (bila berlaku).
        </p>
      </div>

      {/* Duration toggle */}
      <div className="mt-8 flex justify-center">
        <div className="inline-flex flex-wrap justify-center gap-1 rounded-[var(--radius-lg)] border border-[var(--color-border)] bg-[var(--color-surface)] p-1">
          {durations.map((d, i) => {
            const active = customMonths == null && i === durIdx;
            return (
              <button
                key={d.months}
                onClick={() => {
                  setDurIdx(i);
                  setCustomMonths(null);
                }}
                className={`relative rounded-[var(--radius-md)] px-4 py-2 text-sm font-semibold transition-colors ${
                  active
                    ? "bg-gradient-brand text-white shadow-token-sm"
                    : "text-[var(--color-text-muted)] hover:bg-[var(--color-surface-light)] hover:text-[var(--color-text)]"
                }`}
              >
                {d.label}
                {d.discount > 0 && (
                  <span className={`ml-1.5 text-[10px] font-bold ${active ? "text-white/90" : "text-[var(--color-success-fg)]"}`}>
                    −{Math.round(d.discount * 100)}%
                  </span>
                )}
                {d.note && active && (
                  <span className="absolute -top-2 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-full bg-[var(--color-success-fg)] px-2 py-0.5 text-[9px] font-bold text-white">
                    {d.note}
                  </span>
                )}
              </button>
            );
          })}
          <button
            onClick={() => setCustomMonths(customMonths ?? dur.months)}
            className={`rounded-[var(--radius-md)] px-4 py-2 text-sm font-semibold transition-colors ${
              customMonths != null
                ? "bg-gradient-brand text-white shadow-token-sm"
                : "text-[var(--color-text-muted)] hover:bg-[var(--color-surface-light)] hover:text-[var(--color-text)]"
            }`}
          >
            Custom
          </button>
        </div>
      </div>

      {customMonths != null && (
        <div className="mx-auto mt-4 flex max-w-md flex-col items-center gap-2">
          <CustomMonthsPicker value={customMonths} onChange={setCustomMonths} durations={durations} />
          {customDiscount > 0 && (
            <span className="rounded-full bg-[var(--color-success-bg)] px-2.5 py-0.5 text-xs font-bold text-[var(--color-success-fg)]">
              Hemat {Math.round(customDiscount * 100)}% untuk {customMonths} bulan
            </span>
          )}
        </div>
      )}

      {/* Plan cards (sekolah) */}
      <div className="mt-10 grid gap-5 lg:grid-cols-4">
        {schoolTiers.map((p) => {
          const { perMonth } = computePlanPrice(p.monthly, months, durations);
          return (
            <div
              key={p.id}
              className={`relative flex flex-col rounded-[var(--radius-xl)] border bg-[var(--color-surface-light)] p-6 shadow-token-sm transition-all duration-150 hover:-translate-y-0.5 hover:shadow-token-md ${
                p.highlight ? "border-[var(--color-accent)] ring-1 ring-[var(--color-accent)]" : "border-[var(--color-border)]"
              }`}
            >
              {p.badge && (
                <span className="absolute -top-3 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-full bg-gradient-brand px-3 py-1 text-[11px] font-bold text-white shadow-token-sm">
                  {p.badge}
                </span>
              )}
              <h3 className="text-lg font-bold">{p.name}</h3>
              <p className="mt-1 min-h-[2.5rem] text-xs leading-relaxed text-[var(--color-text-muted)]">{p.tagline}</p>

              <div className="mt-4">
                {p.monthly === 0 ? (
                  <p className="font-display text-3xl font-bold">Gratis</p>
                ) : perMonth == null ? (
                  <p className="font-display text-3xl font-bold">Custom</p>
                ) : (
                  <>
                    <p className="font-display text-3xl font-bold">
                      {formatRupiah(perMonth)}
                      <span className="text-sm font-medium text-[var(--color-text-muted)]">/bln</span>
                    </p>
                    {months > 1 && (
                      <p className="mt-1 text-xs text-[var(--color-text-muted)]">
                        Ditagih {formatRupiah(perMonth * months)} / {months} bln
                      </p>
                    )}
                  </>
                )}
              </div>

              <Link href={p.monthly === 0 ? "/register" : p.monthly == null ? "#kontak" : "/register"} className="mt-5">
                <Button variant={p.highlight ? "primary" : "secondary"} className="w-full">
                  {p.cta}
                </Button>
              </Link>

              <ul className="mt-6 space-y-2.5 text-sm">
                {p.features.map((f) => (
                  <li key={f} className="flex items-start gap-2">
                    <svg viewBox="0 0 20 20" fill="currentColor" className="mt-0.5 h-4 w-4 shrink-0 text-[var(--color-success-fg)]">
                      <path fillRule="evenodd" d="M16.704 4.153a.75.75 0 01.143 1.052l-8 10.5a.75.75 0 01-1.127.075l-4.5-4.5a.75.75 0 011.06-1.06l3.894 3.893 7.48-9.817a.75.75 0 011.05-.143z" clipRule="evenodd" />
                    </svg>
                    <span className="text-[var(--color-text-muted)]">{f}</span>
                  </li>
                ))}
              </ul>
            </div>
          );
        })}
      </div>

      {/* Paket khusus Guru Mandiri */}
      <div className="mt-12">
        <div className="text-center">
          <p className="text-xs font-semibold uppercase tracking-wider text-[var(--color-accent-fg)]">Untuk Guru</p>
          <h3 className="mt-2 text-2xl font-bold tracking-tight">Guru individu? Pakai mandiri, tanpa perlu sekolah</h3>
          <p className="mx-auto mt-2 max-w-2xl text-sm text-[var(--color-text-muted)]">
            Cocok untuk bimbel, les privat, atau guru yang ingin ujian sendiri. Daftar gratis + trial paket Guru 3 hari.
          </p>
        </div>

        <div className="mx-auto mt-6 max-w-md">
          <div className="relative flex flex-col rounded-[var(--radius-xl)] border border-[var(--color-accent)] bg-[var(--color-surface-light)] p-6 shadow-token-sm ring-1 ring-[var(--color-accent)]">
            <span className="absolute -top-3 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-full bg-gradient-brand px-3 py-1 text-[11px] font-bold text-white shadow-token-sm">
              {guru.badge ?? "Untuk Guru"}
            </span>
            <h4 className="text-lg font-bold">{guru.name}</h4>
            <p className="mt-1 text-xs leading-relaxed text-[var(--color-text-muted)]">{guru.tagline}</p>

            <div className="mt-4">
              {guru.monthly === 0 ? (
                <p className="font-display text-3xl font-bold">Gratis</p>
              ) : guruPrice == null ? (
                <p className="font-display text-3xl font-bold">Custom</p>
              ) : (
                <>
                  <p className="font-display text-3xl font-bold">
                    {formatRupiah(guruPrice)}
                    <span className="text-sm font-medium text-[var(--color-text-muted)]">/bln</span>
                  </p>
                  {months > 1 && (
                    <p className="mt-1 text-xs text-[var(--color-text-muted)]">
                      Ditagih {formatRupiah(guruPrice * months)} / {months} bln
                    </p>
                  )}
                </>
              )}
            </div>

            <Link href="/register?tipe=guru" className="mt-5">
              <Button variant="primary" className="w-full">{guru.cta}</Button>
            </Link>

            <ul className="mt-6 grid gap-2.5 text-sm sm:grid-cols-2">
              {guru.features.map((f) => (
                <li key={f} className="flex items-start gap-2">
                  <svg viewBox="0 0 20 20" fill="currentColor" className="mt-0.5 h-4 w-4 shrink-0 text-[var(--color-success-fg)]">
                    <path fillRule="evenodd" d="M16.704 4.153a.75.75 0 01.143 1.052l-8 10.5a.75.75 0 01-1.127.075l-4.5-4.5a.75.75 0 011.06-1.06l3.894 3.893 7.48-9.817a.75.75 0 011.05-.143z" clipRule="evenodd" />
                  </svg>
                  <span className="text-[var(--color-text-muted)]">{f}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>
    </section>
  );
}
