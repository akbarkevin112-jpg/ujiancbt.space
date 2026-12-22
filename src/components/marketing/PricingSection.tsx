"use client";

import { useState } from "react";
import Link from "next/link";
import clsx from "clsx";
import { PLANS, DURATIONS, formatRupiah, computePlanPrice, durationDiscount, schoolPlans, resolveGuruPlan, type PlanTier, type DurationOption } from "@/lib/marketing";
import CustomMonthsPicker from "@/components/billing/CustomMonthsPicker";
import Icon from "@/components/ui/icon";

/** "5% untuk 2–3 bulan, 12% untuk 6 bulan, dan 20% untuk 12 bulan" — dari konfigurasi durasi. */
function discountSummary(durations: DurationOption[]): string {
  const groups: Array<{ pct: number; months: number[] }> = [];
  for (const d of durations) {
    if (d.discount <= 0) continue;
    const pct = Math.round(d.discount * 100);
    const last = groups[groups.length - 1];
    if (last && last.pct === pct) last.months.push(d.months);
    else groups.push({ pct, months: [d.months] });
  }
  const parts = groups.map((g) => {
    const a = g.months[0];
    const b = g.months[g.months.length - 1];
    return `${g.pct}% untuk ${a === b ? a : `${a}–${b}`} bulan`;
  });
  if (parts.length === 0) return "";
  if (parts.length === 1) return parts[0];
  return `${parts.slice(0, -1).join(", ")}, dan ${parts[parts.length - 1]}`;
}

function planHref(p: PlanTier) {
  return p.monthly == null ? "#kontak" : "/register";
}

export default function PricingSection({ plans = PLANS, durations = DURATIONS }: { plans?: PlanTier[]; durations?: DurationOption[] }) {
  const [durIdx, setDurIdx] = useState(Math.max(0, durations.length - 1)); // default durasi terpanjang (paling hemat)
  // null = pakai preset; angka = durasi custom pilihan pengunjung (mis. 2, 4, 5 bulan).
  const [customMonths, setCustomMonths] = useState<number | null>(null);
  const dur = durations[Math.min(durIdx, durations.length - 1)] ?? durations[0];
  const months = customMonths ?? dur.months;
  const customDiscount = customMonths != null ? durationDiscount(customMonths, durations) : 0;
  const tiers = schoolPlans(plans);
  const guru = resolveGuruPlan(plans);
  const guruPrice = computePlanPrice(guru.monthly, months, durations).perMonth;
  const hemat = discountSummary(durations);

  const segBtn = (active: boolean) =>
    clsx(
      "focus-ring h-9 rounded-[var(--radius-md)] px-3.5 text-sm font-medium transition-colors",
      active ? "bg-[var(--color-nav)] text-white" : "text-[var(--color-text-muted)] hover:bg-[var(--color-surface-hover)] hover:text-[var(--color-text)]"
    );
  const cellHi = (p: PlanTier) => (p.highlight ? "bg-[var(--color-info-bg)]/70" : "");

  return (
    <section id="harga" className="border-t border-[var(--color-border)] px-5 py-20 sm:px-8 lg:py-24">
      <div className="mx-auto max-w-[1240px]">
        <div className="flex flex-wrap items-end justify-between gap-6">
          <div className="max-w-[720px]">
            <h2 className="text-3xl font-semibold leading-[1.06] tracking-[-0.01em] sm:text-4xl lg:text-[46px]">Harga</h2>
            <p className="mt-4 max-w-[620px] text-lg leading-relaxed text-[var(--color-text-muted)]">
              Per bulan, bayar di muka.{hemat ? ` Hemat ${hemat}.` : ""} Bisa juga pilih jumlah bulan sendiri.
            </p>
          </div>
          <div role="group" aria-label="Lama langganan" className="flex flex-wrap gap-1">
            {durations.map((d, i) => (
              <button
                key={d.months}
                type="button"
                aria-pressed={customMonths == null && i === durIdx}
                onClick={() => {
                  setDurIdx(i);
                  setCustomMonths(null);
                }}
                className={segBtn(customMonths == null && i === durIdx)}
              >
                {d.label}
              </button>
            ))}
            <button
              type="button"
              aria-pressed={customMonths != null}
              onClick={() => setCustomMonths(customMonths ?? dur.months)}
              className={segBtn(customMonths != null)}
            >
              Lainnya
            </button>
          </div>
        </div>

        {customMonths != null && (
          <div className="mt-5 flex flex-wrap items-center justify-end gap-3">
            <CustomMonthsPicker value={customMonths} onChange={setCustomMonths} durations={durations} />
            {customDiscount > 0 && (
              <span className="text-sm text-[var(--color-text-muted)]">
                Hemat {Math.round(customDiscount * 100)}% untuk {customMonths} bulan
              </span>
            )}
          </div>
        )}

        <div className="mt-10 overflow-x-auto">
          <table className="w-full min-w-[900px] text-left text-[15px] tabular-nums">
            <thead>
              <tr>
                <th scope="col" className="w-[22%] border-b-[1.5px] border-[var(--color-text)] py-3.5 pr-5 font-normal text-[var(--color-text-muted)]">
                  Paket
                </th>
                {tiers.map((p) => (
                  <th
                    key={p.id}
                    scope="col"
                    className={clsx(
                      "border-b-[1.5px] border-[var(--color-text)] px-5 py-3.5 text-xl font-semibold",
                      p.highlight && "bg-[var(--color-nav)] text-white"
                    )}
                  >
                    {p.name}
                    <span className={clsx("block text-[13px] font-normal", p.highlight ? "text-[#C7CEE8]" : "invisible")}>
                      {p.highlight ? (p.badge ?? "paling banyak dipilih").toLowerCase() : "-"}
                    </span>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              <tr className="border-b border-[var(--color-border)]">
                <th scope="row" className="py-3.5 pr-5 align-top font-normal text-[var(--color-text-muted)]">Untuk</th>
                {tiers.map((p) => (
                  <td key={p.id} className={clsx("px-5 py-3.5 align-top", cellHi(p))}>
                    {p.tagline}
                  </td>
                ))}
              </tr>
              <tr className="border-b border-[var(--color-border)]">
                <th scope="row" className="py-3.5 pr-5 align-top font-normal text-[var(--color-text-muted)]">Harga per bulan</th>
                {tiers.map((p) => {
                  const { perMonth } = computePlanPrice(p.monthly, months, durations);
                  return (
                    <td key={p.id} className={clsx("px-5 py-3.5 align-top", cellHi(p))}>
                      {perMonth == null ? (
                        <span className="text-xl font-semibold">Sesuai kebutuhan</span>
                      ) : (
                        <>
                          <span className="text-[28px] font-semibold leading-tight">{formatRupiah(perMonth).replace(" ", "")}</span>
                          {perMonth > 0 && months > 1 && (
                            <span className="mt-1 block text-[13px] text-[var(--color-text-muted)]">
                              ditagih {formatRupiah(perMonth * months)} / {months} bulan
                            </span>
                          )}
                        </>
                      )}
                    </td>
                  );
                })}
              </tr>
              <tr className="border-b border-[var(--color-border)]">
                <th scope="row" className="py-3.5 pr-5 align-top font-normal text-[var(--color-text-muted)]">Termasuk</th>
                {tiers.map((p) => (
                  <td key={p.id} className={clsx("px-5 py-3.5 align-top", cellHi(p))}>
                    <ul className="space-y-2">
                      {p.features.map((f) => (
                        <li key={f} className="flex items-start gap-2">
                          <Icon name="check" size={16} strokeWidth={2.4} className="mt-[3px] shrink-0 text-[var(--color-nav)] dark:text-[var(--color-info-fg)]" />
                          <span>{f}</span>
                        </li>
                      ))}
                    </ul>
                  </td>
                ))}
              </tr>
              <tr>
                <td />
                {tiers.map((p) => (
                  <td key={p.id} className={clsx("px-5 py-4", cellHi(p))}>
                    <Link
                      href={planHref(p)}
                      prefetch={false}
                      className={clsx(
                        "inline-flex h-10 items-center rounded-[var(--radius-md)] px-4 text-[15px] font-medium",
                        p.highlight
                          ? "bg-[var(--color-primary)] text-white hover:bg-[var(--color-primary-light)]"
                          : "border border-[var(--color-border-light)] bg-[var(--color-surface)] hover:bg-[var(--color-surface-hover)]"
                      )}
                    >
                      {p.cta}
                    </Link>
                  </td>
                ))}
              </tr>
            </tbody>
          </table>
        </div>

        <div className="mt-8 flex flex-wrap items-center justify-between gap-4 border-t-[1.5px] border-[var(--color-text)] pt-5">
          <p className="max-w-[820px] text-[17px]">
            <strong className="font-semibold">Guru mandiri, tanpa akun sekolah?</strong> Paket {guru.name}{" "}
            {guruPrice ? `${formatRupiah(guruPrice).replace(" ", "")} per bulan` : guru.monthly === 0 ? "gratis" : "sesuai kebutuhan"}
            {guru.features.length > 0 ? `: ${guru.features.slice(0, 4).join(", ")}.` : "."}
          </p>
          <Link
            href="/register?tipe=guru"
            prefetch={false}
            className="inline-flex h-10 items-center rounded-[var(--radius-md)] border border-[var(--color-border-light)] bg-[var(--color-surface)] px-4 text-[15px] font-medium hover:bg-[var(--color-surface-hover)]"
          >
            Daftar sebagai guru
          </Link>
        </div>
      </div>
    </section>
  );
}
