"use client";

import { useMemo, useRef, useState, useTransition, type TransitionStartFunction } from "react";
import { useRouter } from "next/navigation";
import { Card } from "@/components/ui/card";
import Button from "@/components/ui/button";
import { useToast } from "@/components/ui/toast";
import { formatRupiah, computePlanPrice, type PlanTier } from "@/lib/marketing";
import { buildWaLink } from "@/lib/whatsapp";
import type { PaymentConfig } from "@/lib/payment-config";
import type { SubscriptionRequest, InstitutionPlan } from "@/types";
import {
  createSubscriptionRequest,
  cancelSubscriptionRequest,
  type SubscriptionContext,
} from "@/app/actions/subscription";

function waMessage(school: string, planName: string, months: number, amount: number, ref?: string): string {
  const rp = amount > 0 ? ` senilai ${formatRupiah(amount)}` : "";
  const r = ref ? ` (ref: ${ref.slice(0, 8)})` : "";
  return `Halo, saya dari ${school}. Saya ingin berlangganan paket ${planName} untuk ${months} bulan${rp}${r}. Mohon konfirmasi pembayarannya. Terima kasih.`;
}

function PaymentInstructions({ payment }: { payment: PaymentConfig }) {
  const hasAny = payment.banks.length > 0 || payment.qrisImageUrl || payment.ewallets.length > 0;
  return (
    <div className="space-y-3 rounded-[var(--radius-lg)] border border-[var(--color-border)] bg-[var(--color-surface)] p-4">
      <p className="text-sm font-bold">Cara pembayaran</p>
      {payment.instructions && (
        <p className="whitespace-pre-line text-xs text-[var(--color-text-muted)]">{payment.instructions}</p>
      )}
      {!hasAny && (
        <p className="text-xs text-[var(--color-text-muted)]">
          Detail rekening belum disetel. Silakan langsung konfirmasi via WhatsApp di bawah.
        </p>
      )}
      {payment.banks.length > 0 && (
        <div className="space-y-1.5">
          {payment.banks.map((b, i) => (
            <div key={i} className="flex flex-wrap items-baseline justify-between gap-2 rounded-[var(--radius-md)] bg-[var(--color-surface-light)] px-3 py-2 text-sm">
              <span className="font-semibold">{b.bank}</span>
              <span className="font-mono tracking-wide">{b.accountNumber}</span>
              <span className="text-xs text-[var(--color-text-muted)]">a.n. {b.accountName}</span>
            </div>
          ))}
        </div>
      )}
      {payment.ewallets.length > 0 && (
        <div className="space-y-1.5">
          {payment.ewallets.map((w, i) => (
            <div key={i} className="flex flex-wrap items-baseline justify-between gap-2 rounded-[var(--radius-md)] bg-[var(--color-surface-light)] px-3 py-2 text-sm">
              <span className="font-semibold">{w.provider}</span>
              <span className="font-mono tracking-wide">{w.number}</span>
              <span className="text-xs text-[var(--color-text-muted)]">a.n. {w.name}</span>
            </div>
          ))}
        </div>
      )}
      {payment.qrisImageUrl && (
        <div className="flex flex-col items-center gap-1 pt-1">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={payment.qrisImageUrl} alt="QRIS" className="h-44 w-44 rounded-[var(--radius-md)] border border-[var(--color-border)] object-contain" />
          <span className="text-[11px] text-[var(--color-text-muted)]">Scan QRIS dari m-banking / e-wallet</span>
        </div>
      )}
    </div>
  );
}

export default function SubscriptionManager({ ctx }: { ctx: SubscriptionContext }) {
  const toast = useToast();
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [uploading, setUploading] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  const { plan, pricing, payment, institutionName } = ctx;

  // Paket yang bisa diajukan = berharga tetap; difilter menurut jenis tenant:
  // guru mandiri (individual) → hanya paket "Guru"; sekolah → basic/pro/… (tanpa Guru).
  const selectablePlans = useMemo<PlanTier[]>(() => {
    const paid = pricing.plans.filter((p) => p.monthly != null && p.monthly > 0);
    return ctx.institutionType === "individual"
      ? paid.filter((p) => p.id === "guru")
      : paid.filter((p) => p.id !== "guru");
  }, [pricing.plans, ctx.institutionType]);
  // Paket custom (Institusi) hanya relevan untuk sekolah.
  const customPlan = ctx.institutionType === "individual" ? undefined : pricing.plans.find((p) => p.monthly == null);

  const [planId, setPlanId] = useState<string>(() => selectablePlans.find((p) => p.highlight)?.id ?? selectablePlans[0]?.id ?? "pro");
  const [months, setMonths] = useState<number>(() => pricing.durations[0]?.months ?? 1);

  const tier = selectablePlans.find((p) => p.id === planId) ?? selectablePlans[0];
  const { total } = computePlanPrice(tier?.monthly ?? null, months, pricing.durations);
  const amount = total ?? 0;

  const onUpload = async (file: File | undefined): Promise<string | null> => {
    if (!file) return null;
    setUploading(true);
    try {
      const fd = new FormData();
      fd.append("file", file);
      const res = await fetch("/api/upload/image", { method: "POST", body: fd });
      const data = (await res.json()) as { url?: string; error?: string };
      if (!res.ok || !data.url) {
        toast.error(data.error ?? "Gagal mengunggah bukti.");
        return null;
      }
      return data.url;
    } catch {
      toast.error("Gagal mengunggah bukti.");
      return null;
    } finally {
      setUploading(false);
    }
  };

  const [proofUrl, setProofUrl] = useState<string | null>(null);

  const submit = () =>
    startTransition(async () => {
      const res = await createSubscriptionRequest({ plan: planId as InstitutionPlan, durationMonths: months, proofUrl });
      if (res.error || !res.request) {
        toast.error(res.error ?? "Gagal mengirim permintaan.");
        return;
      }
      // Buka WhatsApp konfirmasi.
      const link = buildWaLink(payment.whatsappNumber, waMessage(institutionName, tier?.name ?? planId, months, amount, res.request.id));
      window.open(link, "_blank", "noopener,noreferrer");
      toast.success("Permintaan terkirim. Lanjutkan konfirmasi via WhatsApp.");
      router.refresh();
    });

  if (!ctx.supported) {
    return (
      <Card className="space-y-2">
        <p className="text-sm font-bold">Langganan belum aktif</p>
        <p className="text-sm text-[var(--color-text-muted)]">
          Fitur langganan online belum diaktifkan. Untuk berlangganan, silakan hubungi kami via WhatsApp.
        </p>
        <a href={buildWaLink(payment.whatsappNumber, `Halo, saya dari ${institutionName} ingin berlangganan Portal Ujian CBT.`)} target="_blank" rel="noopener noreferrer">
          <Button>Hubungi via WhatsApp</Button>
        </a>
      </Card>
    );
  }

  return (
    <div className="space-y-5">
      {/* Paket aktif */}
      {plan && (
        <Card className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded-full bg-[var(--color-primary)]/15 px-2.5 py-0.5 text-xs font-bold text-[var(--color-primary-light)]">{plan.label}</span>
            <span className="text-sm text-[var(--color-text-muted)]">maks {plan.limits.maxConcurrentStudents.toLocaleString("id-ID")} peserta bersamaan</span>
          </div>
          {plan.isTrial && plan.trialDaysLeft > 0 && (
            <p className="text-sm text-[var(--color-text-muted)]">Masa coba tersisa <b>{plan.trialDaysLeft} hari</b>.</p>
          )}
          {plan.planExpiresAt && plan.plan !== "gratis" && (
            <p className="text-sm text-[var(--color-text-muted)]">Aktif hingga <b>{new Date(plan.planExpiresAt).toLocaleDateString("id-ID", { day: "numeric", month: "long", year: "numeric" })}</b>{plan.planDaysLeft > 0 ? ` (${plan.planDaysLeft} hari lagi)` : ""}.</p>
          )}
        </Card>
      )}

      {ctx.pending ? (
        <PendingCard req={ctx.pending} ctx={ctx} pending={pending} startTransition={startTransition} toast={toast} router={router} />
      ) : (
        <Card className="space-y-5">
          <div>
            <h2 className="text-lg font-bold">Ajukan / Perpanjang Langganan</h2>
            <p className="mt-1 text-sm text-[var(--color-text-muted)]">Pilih paket & durasi, lakukan pembayaran, lalu konfirmasi via WhatsApp.</p>
          </div>

          {/* Pilih paket */}
          <div className="grid gap-2 sm:grid-cols-2">
            {selectablePlans.map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => setPlanId(p.id)}
                className={`rounded-[var(--radius-lg)] border p-3 text-left transition-colors ${
                  planId === p.id
                    ? "border-[var(--color-accent)] bg-[var(--color-accent-bg)]"
                    : "border-[var(--color-border)] hover:bg-[var(--color-surface-light)]"
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm font-bold">{p.name}</span>
                  {p.badge && <span className="rounded-full bg-gradient-brand px-2 py-0.5 text-[10px] font-bold text-white">{p.badge}</span>}
                </div>
                <p className="mt-0.5 text-xs text-[var(--color-text-muted)]">{p.tagline}</p>
              </button>
            ))}
          </div>

          {/* Pilih durasi */}
          <div>
            <p className="mb-1.5 text-xs font-medium text-[var(--color-text-muted)]">Durasi</p>
            <div className="flex flex-wrap gap-2">
              {pricing.durations.map((d) => (
                <button
                  key={d.months}
                  type="button"
                  onClick={() => setMonths(d.months)}
                  className={`rounded-[var(--radius-md)] border px-3 py-1.5 text-sm font-semibold transition-colors ${
                    months === d.months
                      ? "border-[var(--color-accent)] bg-[var(--color-accent-bg)] text-[var(--color-accent-fg)]"
                      : "border-[var(--color-border)] text-[var(--color-text-muted)] hover:bg-[var(--color-surface-light)]"
                  }`}
                >
                  {d.label}
                  {d.discount > 0 && <span className="ml-1 text-[10px] font-bold text-[var(--color-success-fg)]">−{Math.round(d.discount * 100)}%</span>}
                </button>
              ))}
            </div>
          </div>

          {/* Ringkasan harga */}
          <div className="flex items-baseline justify-between rounded-[var(--radius-lg)] bg-[var(--color-surface)] px-4 py-3">
            <span className="text-sm text-[var(--color-text-muted)]">Total {months} bulan</span>
            <span className="font-display text-2xl font-bold">{formatRupiah(amount)}</span>
          </div>

          {/* Cara bayar */}
          <PaymentInstructions payment={payment} />

          {/* Bukti opsional */}
          <div className="flex flex-wrap items-center gap-2">
            <Button type="button" variant="secondary" size="sm" loading={uploading} onClick={() => fileRef.current?.click()}>
              {proofUrl ? "Ganti bukti" : "Unggah bukti (opsional)"}
            </Button>
            {proofUrl && <span className="text-xs text-[var(--color-success-fg)]">Bukti terlampir ✓</span>}
            <input
              ref={fileRef}
              type="file"
              accept="image/png,image/jpeg,image/webp"
              className="hidden"
              onChange={async (e) => {
                const url = await onUpload(e.target.files?.[0]);
                if (url) setProofUrl(url);
                if (fileRef.current) fileRef.current.value = "";
              }}
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[var(--color-border)] pt-4">
            {customPlan && (
              <a
                href={buildWaLink(payment.whatsappNumber, `Halo, saya dari ${institutionName} tertarik paket ${customPlan.name}.`)}
                target="_blank"
                rel="noopener noreferrer"
                className="text-xs font-semibold text-[var(--color-primary-light)] hover:underline"
              >
                Butuh {customPlan.name}? Hubungi via WhatsApp →
              </a>
            )}
            <Button type="button" onClick={submit} loading={pending} disabled={!tier} className="ml-auto">
              Ajukan & Konfirmasi WhatsApp
            </Button>
          </div>
        </Card>
      )}
    </div>
  );
}

function PendingCard({
  req,
  ctx,
  pending,
  startTransition,
  toast,
  router,
}: {
  req: SubscriptionRequest;
  ctx: SubscriptionContext;
  pending: boolean;
  startTransition: TransitionStartFunction;
  toast: ReturnType<typeof useToast>;
  router: ReturnType<typeof useRouter>;
}) {
  const planName = ctx.pricing.plans.find((p) => p.id === req.plan)?.name ?? req.plan.toUpperCase();
  const link = buildWaLink(ctx.payment.whatsappNumber, waMessage(ctx.institutionName, planName, req.duration_months, req.amount, req.id));

  const cancel = () =>
    startTransition(async () => {
      const res = await cancelSubscriptionRequest(req.id);
      if (res.error) {
        toast.error(res.error);
        return;
      }
      toast.success("Permintaan dibatalkan.");
      router.refresh();
    });

  return (
    <Card className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <span className="rounded-full bg-[var(--color-warning-bg)] px-2.5 py-0.5 text-xs font-bold text-[var(--color-warning-fg)]">Menunggu verifikasi</span>
        <span className="text-sm font-bold">{planName} · {req.duration_months} bulan</span>
        <span className="text-sm text-[var(--color-text-muted)]">{req.amount > 0 ? formatRupiah(req.amount) : "harga menyusul"}</span>
      </div>
      <p className="text-sm text-[var(--color-text-muted)]">
        Permintaanmu sudah kami terima. Lakukan pembayaran (bila belum) lalu konfirmasi via WhatsApp. Paket diaktifkan setelah pembayaran diverifikasi.
      </p>

      <PaymentInstructions payment={ctx.payment} />

      <div className="flex flex-wrap items-center gap-2 border-t border-[var(--color-border)] pt-4">
        <a href={link} target="_blank" rel="noopener noreferrer">
          <Button type="button">Konfirmasi via WhatsApp</Button>
        </a>
        <Button type="button" variant="ghost" className="!text-[var(--color-danger-fg)]" loading={pending} onClick={cancel}>
          Batalkan permintaan
        </Button>
      </div>
    </Card>
  );
}
