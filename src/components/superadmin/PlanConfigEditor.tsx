"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Card } from "@/components/ui/card";
import Button from "@/components/ui/button";
import { Input, Select } from "@/components/ui/form-field";
import { useToast } from "@/components/ui/toast";
import { DEFAULT_PRICING, formatRupiah, type PricingConfig, type PlanTier, type DurationOption } from "@/lib/marketing";
import { updatePricingConfig } from "@/app/actions/pricing";

type PriceKind = "berbayar" | "gratis" | "custom";
const priceKind = (monthly: number | null): PriceKind => (monthly === null ? "custom" : monthly === 0 ? "gratis" : "berbayar");

function FieldLabel({ children }: { children: React.ReactNode }) {
  return <span className="mb-1 block text-[11px] font-medium text-[var(--color-text-muted)]">{children}</span>;
}

export default function PlanConfigEditor({ initial }: { initial: PricingConfig }) {
  const toast = useToast();
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [plans, setPlans] = useState<PlanTier[]>(initial.plans);
  const [durations, setDurations] = useState<DurationOption[]>(initial.durations);

  const patchPlan = (i: number, patch: Partial<PlanTier>) =>
    setPlans((prev) => prev.map((p, idx) => (idx === i ? { ...p, ...patch } : p)));
  const patchDur = (i: number, patch: Partial<DurationOption>) =>
    setDurations((prev) => prev.map((d, idx) => (idx === i ? { ...d, ...patch } : d)));

  const setKind = (i: number, kind: PriceKind) => {
    if (kind === "gratis") patchPlan(i, { monthly: 0 });
    else if (kind === "custom") patchPlan(i, { monthly: null });
    else {
      const cur = plans[i].monthly;
      patchPlan(i, { monthly: cur && cur > 0 ? cur : 100000 });
    }
  };

  const save = () =>
    startTransition(async () => {
      const res = await updatePricingConfig({ plans, durations });
      if (res.error) {
        toast.error(res.error);
        return;
      }
      toast.success("Harga & paket disimpan. Landing diperbarui.");
      router.refresh();
    });

  const resetDefaults = () => {
    setPlans(DEFAULT_PRICING.plans);
    setDurations(DEFAULT_PRICING.durations);
    toast.info("Dikembalikan ke default (belum disimpan).");
  };

  // Pratinjau harga durasi terpanjang utk tiap paket.
  const longest = durations.reduce((a, b) => (b.months > a.months ? b : a), durations[0] ?? { months: 1, discount: 0, label: "" });

  return (
    <Card className="space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold">Harga &amp; Paket (Landing)</h2>
          <p className="mt-1 text-sm text-[var(--color-text-muted)]">
            Edit teks &amp; harga yang tampil di halaman depan. Tidak mengubah batas/enforcement paket di sistem.
          </p>
        </div>
        <Button type="button" size="sm" variant="ghost" onClick={resetDefaults}>Kembalikan default</Button>
      </div>

      {/* Durasi & diskon */}
      <section>
        <h3 className="mb-2 text-xs font-semibold uppercase tracking-wider text-[var(--color-text-muted)]">Durasi &amp; Diskon</h3>
        <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
          {durations.map((d, i) => (
            <div key={i} className="space-y-2 rounded-[var(--radius-md)] border border-[var(--color-border)] p-3">
              <label className="block">
                <FieldLabel>Label</FieldLabel>
                <Input value={d.label} onChange={(e) => patchDur(i, { label: e.target.value })} />
              </label>
              <div className="grid grid-cols-2 gap-2">
                <label className="block">
                  <FieldLabel>Bulan</FieldLabel>
                  <Input type="number" min="1" value={d.months} onChange={(e) => patchDur(i, { months: Number(e.target.value) || 1 })} />
                </label>
                <label className="block">
                  <FieldLabel>Diskon %</FieldLabel>
                  <Input type="number" min="0" max="90" value={Math.round(d.discount * 100)} onChange={(e) => patchDur(i, { discount: (Number(e.target.value) || 0) / 100 })} />
                </label>
              </div>
              <label className="block">
                <FieldLabel>Catatan (opsional)</FieldLabel>
                <Input value={d.note ?? ""} onChange={(e) => patchDur(i, { note: e.target.value || undefined })} placeholder="mis. Paling Hemat" />
              </label>
            </div>
          ))}
        </div>
      </section>

      {/* Paket */}
      <section className="space-y-3">
        <h3 className="text-xs font-semibold uppercase tracking-wider text-[var(--color-text-muted)]">Paket</h3>
        {plans.map((p, i) => {
          const kind = priceKind(p.monthly);
          const perMonth = p.monthly && p.monthly > 0 ? Math.round((p.monthly * (1 - (longest?.discount ?? 0))) / 1000) * 1000 : null;
          return (
            <div key={p.id} className="space-y-3 rounded-[var(--radius-lg)] border border-[var(--color-border)] p-4">
              <div className="flex items-center justify-between gap-2">
                <span className="text-sm font-bold">{p.name || p.id}</span>
                <label className="flex items-center gap-1.5 text-xs text-[var(--color-text-muted)]">
                  <input type="checkbox" checked={!!p.highlight} onChange={(e) => patchPlan(i, { highlight: e.target.checked })} className="h-4 w-4 accent-[var(--color-primary)]" />
                  Sorot (populer)
                </label>
              </div>

              <div className="grid gap-2 sm:grid-cols-2">
                <label className="block">
                  <FieldLabel>Nama paket</FieldLabel>
                  <Input value={p.name} onChange={(e) => patchPlan(i, { name: e.target.value })} />
                </label>
                <label className="block">
                  <FieldLabel>CTA tombol</FieldLabel>
                  <Input value={p.cta} onChange={(e) => patchPlan(i, { cta: e.target.value })} />
                </label>
              </div>

              <label className="block">
                <FieldLabel>Tagline</FieldLabel>
                <Input value={p.tagline} onChange={(e) => patchPlan(i, { tagline: e.target.value })} />
              </label>

              <div className="grid gap-2 sm:grid-cols-3">
                <label className="block">
                  <FieldLabel>Tipe harga</FieldLabel>
                  <Select value={kind} onChange={(e) => setKind(i, e.target.value as PriceKind)}>
                    <option value="berbayar">Berbayar</option>
                    <option value="gratis">Gratis</option>
                    <option value="custom">Custom</option>
                  </Select>
                </label>
                <label className="block">
                  <FieldLabel>Harga/bln (Rp)</FieldLabel>
                  <Input
                    type="number"
                    min="0"
                    value={kind === "berbayar" ? (p.monthly ?? 0) : ""}
                    disabled={kind !== "berbayar"}
                    onChange={(e) => patchPlan(i, { monthly: Number(e.target.value) || 0 })}
                    placeholder={kind === "gratis" ? "Gratis" : kind === "custom" ? "Custom" : "0"}
                  />
                </label>
                <label className="block">
                  <FieldLabel>Badge (opsional)</FieldLabel>
                  <Input value={p.badge ?? ""} onChange={(e) => patchPlan(i, { badge: e.target.value || undefined })} placeholder="mis. Paling Populer" />
                </label>
              </div>

              {perMonth != null && longest && (
                <p className="text-[11px] text-[var(--color-text-muted)]">
                  Pratinjau {longest.label}: <span className="font-semibold">{formatRupiah(perMonth)}/bln</span>
                  {longest.months > 1 ? ` · ditagih ${formatRupiah(perMonth * longest.months)}` : ""}
                </p>
              )}

              <label className="block">
                <FieldLabel>Fitur (satu per baris)</FieldLabel>
                <textarea
                  value={p.features.join("\n")}
                  onChange={(e) => patchPlan(i, { features: e.target.value.split("\n") })}
                  rows={Math.max(4, p.features.length + 1)}
                  className="w-full rounded-[var(--radius-md)] border border-[var(--color-border-light)] bg-[var(--color-surface)] px-3 py-2 text-sm focus:border-[var(--color-primary)] focus:outline-none"
                />
              </label>
            </div>
          );
        })}
      </section>

      <div className="flex justify-end gap-2 border-t border-[var(--color-border)] pt-4">
        <Button type="button" onClick={save} loading={pending}>Simpan &amp; Terbitkan</Button>
      </div>
    </Card>
  );
}
