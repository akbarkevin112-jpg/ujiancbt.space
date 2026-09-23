"use client";

import { useCallback, useEffect, useMemo, useRef, useState, useTransition, type TransitionStartFunction } from "react";
import { useRouter } from "next/navigation";
import { QRCodeSVG } from "qrcode.react";
import { Card } from "@/components/ui/card";
import Button from "@/components/ui/button";
import Modal from "@/components/ui/modal";
import ZoomableImage from "@/components/ui/ZoomableImage";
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
import { createGatewayPayment, getGatewayPaymentStatus, type GatewayInvoice } from "@/app/actions/ipaymu";
import { createMayarPayment, getMayarPaymentStatus, type MayarPaymentInvoice } from "@/app/actions/mayar";

const VA_BANKS = [
  { id: "bca", label: "BCA" },
  { id: "bni", label: "BNI" },
  { id: "bri", label: "BRI" },
  { id: "mandiri", label: "Mandiri" },
  { id: "permata", label: "Permata" },
  { id: "cimb", label: "CIMB Niaga" },
];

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
          <ZoomableImage
            src={payment.qrisImageUrl}
            alt="QRIS"
            className="h-44 w-44 rounded-[var(--radius-md)] border border-[var(--color-border)] object-contain"
          />
          <span className="text-[11px] text-[var(--color-text-muted)]">Klik QRIS untuk perbesar, lalu scan dari m-banking / e-wallet</span>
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
  // Default ke durasi terpanjang (paling hemat) — samakan dengan tampilan Landing Page.
  const [months, setMonths] = useState<number>(() => pricing.durations[pricing.durations.length - 1]?.months ?? pricing.durations[0]?.months ?? 1);

  const tier = selectablePlans.find((p) => p.id === planId) ?? selectablePlans[0];
  const { perMonth, total } = computePlanPrice(tier?.monthly ?? null, months, pricing.durations);
  const amount = total ?? 0;
  const durDiscount = pricing.durations.find((d) => d.months === months)?.discount ?? 0;

  // Metode pembayaran: iPaymu (QRIS/VA in-app) vs Mayar (redirect) vs manual + WA.
  const [payMode, setPayMode] = useState<"ipaymu" | "mayar" | "manual">(() =>
    ctx.ipaymuEnabled ? "ipaymu" : ctx.mayarEnabled ? "mayar" : "manual"
  );
  const [gwMethod, setGwMethod] = useState<"qris" | "va">("qris");
  const [vaBank, setVaBank] = useState("bca");
  const [invoice, setInvoice] = useState<GatewayInvoice | null>(null);
  const [mayarInvoice, setMayarInvoice] = useState<MayarPaymentInvoice | null>(null);

  // Invoice iPaymu yang masih pending dari server (mis. setelah reload halaman).
  const serverInvoice = useMemo<GatewayInvoice | null>(() => {
    const p = ctx.pending;
    if (!p || p.payment_provider !== "ipaymu") return null;
    if (!p.payment_qr && !p.payment_no) return null;
    if (p.payment_expired_at && new Date(p.payment_expired_at).getTime() <= Date.now()) return null;
    return {
      requestId: p.id,
      method: p.payment_method === "va" ? "va" : "qris",
      channel: p.payment_channel ?? null,
      paymentNo: p.payment_no ?? null,
      qr: p.payment_qr ?? null,
      amount: p.amount,
      expiredAt: p.payment_expired_at ?? null,
    };
  }, [ctx.pending]);

  // Invoice Mayar yang masih pending dari server. payment_qr dipakai kembali untuk
  // menyimpan link checkout (bukan string QR) -- lihat lib/services/mayar-payment.ts.
  const serverMayarInvoice = useMemo<MayarPaymentInvoice | null>(() => {
    const p = ctx.pending;
    if (!p || p.payment_provider !== "mayar") return null;
    if (!p.payment_qr) return null;
    if (p.payment_expired_at && new Date(p.payment_expired_at).getTime() <= Date.now()) return null;
    return {
      requestId: p.id,
      link: p.payment_qr,
      amount: p.amount,
      expiredAt: p.payment_expired_at ?? null,
    };
  }, [ctx.pending]);

  const activeInvoice = invoice ?? serverInvoice;
  const activeMayarInvoice = mayarInvoice ?? serverMayarInvoice;
  const manualPending =
    ctx.pending && ctx.pending.payment_provider !== "ipaymu" && ctx.pending.payment_provider !== "mayar" ? ctx.pending : null;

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

  const submitManual = () =>
    startTransition(async () => {
      const res = await createSubscriptionRequest({ plan: planId as InstitutionPlan, durationMonths: months, proofUrl });
      if (res.error || !res.request) {
        toast.error(res.error ?? "Gagal mengirim permintaan.");
        return;
      }
      const link = buildWaLink(payment.whatsappNumber, waMessage(institutionName, tier?.name ?? planId, months, amount, res.request.id));
      window.open(link, "_blank", "noopener,noreferrer");
      toast.success("Permintaan terkirim. Lanjutkan konfirmasi via WhatsApp.");
      router.refresh();
    });

  const createGateway = () =>
    startTransition(async () => {
      const res = await createGatewayPayment({
        plan: planId as InstitutionPlan,
        durationMonths: months,
        method: gwMethod,
        channel: gwMethod === "va" ? vaBank : undefined,
      });
      if (res.error || !res.invoice) {
        toast.error(res.error ?? "Gagal membuat pembayaran.");
        return;
      }
      setInvoice(res.invoice);
    });

  const createMayar = () =>
    startTransition(async () => {
      const res = await createMayarPayment({ plan: planId as InstitutionPlan, durationMonths: months });
      if (res.error || !res.invoice) {
        toast.error(res.error ?? "Gagal membuat pembayaran.");
        return;
      }
      setMayarInvoice(res.invoice);
    });

  const clearInvoice = useCallback(() => {
    setInvoice(null);
    setMayarInvoice(null);
    router.refresh();
  }, [router]);

  // Batal (atau "buat pembayaran baru" saat kedaluwarsa): batalkan baris di server
  // dulu (idempotent — no-op aman bila sudah bukan 'pending', mis. baru saja
  // diaktifkan webhook), baru bersihkan invoice lokal.
  const cancelGatewayInvoice = (requestId: string) =>
    startTransition(async () => {
      const res = await cancelSubscriptionRequest(requestId);
      if (res.error) {
        toast.error(res.error);
        return;
      }
      clearInvoice();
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

  const tabCls = (active: boolean) =>
    `rounded-md px-3 py-2 text-center text-sm font-semibold transition-colors ${
      active ? "bg-[var(--color-surface-light)] text-[var(--color-text)] shadow-token-sm" : "text-[var(--color-text-muted)] hover:text-[var(--color-text)]"
    }`;
  const chipCls = (active: boolean) =>
    `rounded-[var(--radius-md)] border px-3 py-1.5 text-sm font-semibold transition-colors ${
      active ? "border-[var(--color-accent)] bg-[var(--color-accent-bg)] text-[var(--color-accent-fg)]" : "border-[var(--color-border)] text-[var(--color-text-muted)] hover:bg-[var(--color-surface-light)]"
    }`;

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

      {activeInvoice ? (
        <GatewayInvoicePanel
          invoice={activeInvoice}
          onDone={clearInvoice}
          onCancel={() => cancelGatewayInvoice(activeInvoice.requestId)}
          canceling={pending}
        />
      ) : activeMayarInvoice ? (
        <MayarInvoicePanel
          invoice={activeMayarInvoice}
          onDone={clearInvoice}
          onCancel={() => cancelGatewayInvoice(activeMayarInvoice.requestId)}
          canceling={pending}
        />
      ) : manualPending ? (
        <PendingCard req={manualPending} ctx={ctx} pending={pending} startTransition={startTransition} toast={toast} router={router} />
      ) : (
        <Card className="space-y-5">
          <div>
            <h2 className="text-lg font-bold">Ajukan / Perpanjang Langganan</h2>
            <p className="mt-1 text-sm text-[var(--color-text-muted)]">Pilih paket & durasi, lalu bayar.</p>
          </div>

          {/* Pemilih metode bayar */}
          {(ctx.ipaymuEnabled || ctx.mayarEnabled) && (
            <div
              className={`grid gap-1 rounded-[var(--radius-lg)] border border-[var(--color-border)] bg-[var(--color-surface)] p-1 ${
                ctx.ipaymuEnabled && ctx.mayarEnabled ? "grid-cols-3" : "grid-cols-2"
              }`}
            >
              {ctx.ipaymuEnabled && (
                <button type="button" onClick={() => setPayMode("ipaymu")} className={tabCls(payMode === "ipaymu")}>⚡ QRIS/VA Otomatis</button>
              )}
              {ctx.mayarEnabled && (
                <button type="button" onClick={() => setPayMode("mayar")} className={tabCls(payMode === "mayar")}>🔗 Bayar via Link</button>
              )}
              <button type="button" onClick={() => setPayMode("manual")} className={tabCls(payMode === "manual")}>💬 Manual + WhatsApp</button>
            </div>
          )}

          {/* Pilih paket */}
          <div className="grid gap-2 sm:grid-cols-2">
            {selectablePlans.map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => setPlanId(p.id)}
                className={`rounded-[var(--radius-lg)] border p-3 text-left transition-colors ${
                  planId === p.id ? "border-[var(--color-accent)] bg-[var(--color-accent-bg)]" : "border-[var(--color-border)] hover:bg-[var(--color-surface-light)]"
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
                <button key={d.months} type="button" onClick={() => setMonths(d.months)} className={chipCls(months === d.months)}>
                  {d.label}
                  {d.discount > 0 && <span className="ml-1 text-[10px] font-bold text-[var(--color-success-fg)]">−{Math.round(d.discount * 100)}%</span>}
                </button>
              ))}
            </div>
          </div>

          {/* Ringkasan harga — pimpin per bulan (samakan dgn Landing Page), total ditagih di bawah */}
          <div className="flex items-center justify-between gap-3 rounded-[var(--radius-lg)] bg-[var(--color-surface)] px-4 py-3">
            <div>
              <p className="font-display text-2xl font-bold">
                {formatRupiah(perMonth ?? amount)}
                <span className="text-sm font-medium text-[var(--color-text-muted)]">/bln</span>
              </p>
              <p className="mt-0.5 text-xs text-[var(--color-text-muted)]">
                {months > 1 ? `Ditagih ${formatRupiah(amount)} untuk ${months} bulan` : `Ditagih ${formatRupiah(amount)} / bulan`}
              </p>
            </div>
            {durDiscount > 0 && (
              <span className="shrink-0 rounded-full bg-[var(--color-success-bg)] px-2.5 py-0.5 text-xs font-bold text-[var(--color-success-fg)]">
                Hemat {Math.round(durDiscount * 100)}%
              </span>
            )}
          </div>

          {payMode === "ipaymu" ? (
            <>
              {/* Sub-metode QRIS / VA */}
              <div className="space-y-2">
                <p className="text-xs font-medium text-[var(--color-text-muted)]">Metode pembayaran</p>
                <div className="flex flex-wrap gap-2">
                  <button type="button" onClick={() => setGwMethod("qris")} className={chipCls(gwMethod === "qris")}>QRIS</button>
                  <button type="button" onClick={() => setGwMethod("va")} className={chipCls(gwMethod === "va")}>Virtual Account</button>
                </div>
                {gwMethod === "va" && (
                  <select
                    value={vaBank}
                    onChange={(e) => setVaBank(e.target.value)}
                    className="w-full rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-2 text-sm"
                  >
                    {VA_BANKS.map((b) => (
                      <option key={b.id} value={b.id}>Virtual Account {b.label}</option>
                    ))}
                  </select>
                )}
                {gwMethod === "qris" && (
                  <p className="text-xs text-[var(--color-text-muted)]">QRIS bisa dibayar dari GoPay, OVO, DANA, ShopeePay, atau m-banking apa pun.</p>
                )}
              </div>

              <div className="flex flex-col gap-2 border-t border-[var(--color-border)] pt-4">
                <Button type="button" onClick={createGateway} loading={pending} disabled={!tier || amount <= 0} className="w-full">
                  Bayar {formatRupiah(amount)} — {gwMethod === "qris" ? "QRIS" : `VA ${VA_BANKS.find((b) => b.id === vaBank)?.label ?? ""}`}
                </Button>
                <p className="text-center text-xs text-[var(--color-text-muted)]">Pembayaran diverifikasi otomatis — paket aktif begitu pembayaran diterima.</p>
              </div>
            </>
          ) : payMode === "mayar" ? (
            <>
              <div className="rounded-[var(--radius-lg)] bg-[var(--color-surface)] p-4 text-sm text-[var(--color-text-muted)]">
                Kamu akan diarahkan ke halaman pembayaran aman milik Mayar untuk menyelesaikan transaksi.
              </div>
              <div className="flex flex-col gap-2 border-t border-[var(--color-border)] pt-4">
                <Button type="button" onClick={createMayar} loading={pending} disabled={!tier || amount <= 0} className="w-full">
                  Bayar {formatRupiah(amount)} via Mayar →
                </Button>
                <p className="text-center text-xs text-[var(--color-text-muted)]">Pembayaran diverifikasi otomatis — paket aktif begitu pembayaran diterima.</p>
              </div>
            </>
          ) : (
            <>
              {/* Cara bayar manual */}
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
                <Button type="button" onClick={submitManual} loading={pending} disabled={!tier} className="ml-auto">
                  Ajukan & Konfirmasi WhatsApp
                </Button>
              </div>
            </>
          )}
        </Card>
      )}
    </div>
  );
}

function GatewayInvoicePanel({
  invoice,
  onDone,
  onCancel,
  canceling,
}: {
  invoice: GatewayInvoice;
  onDone: () => void;
  onCancel: () => void;
  canceling: boolean;
}) {
  const toast = useToast();
  const [checking, setChecking] = useState(false);
  const [expired, setExpired] = useState(false);
  const [qrZoomOpen, setQrZoomOpen] = useState(false);

  const check = useCallback(
    async (manual: boolean): Promise<void> => {
      if (manual) setChecking(true);
      try {
        const s = await getGatewayPaymentStatus(invoice.requestId);
        if (s.status === "approved") {
          toast.success("Pembayaran diterima! Paket kamu sudah aktif. 🎉");
          onDone();
          return;
        }
        if (s.status === "expired" || s.status === "canceled") {
          setExpired(true);
          return;
        }
        if (manual) toast.error("Belum ada pembayaran masuk. Coba lagi setelah membayar.");
      } finally {
        if (manual) setChecking(false);
      }
    },
    [invoice.requestId, toast, onDone]
  );

  useEffect(() => {
    let alive = true;
    const t = setInterval(() => {
      if (alive) void check(false);
    }, 5000);
    return () => {
      alive = false;
      clearInterval(t);
    };
  }, [check]);

  const isUrl = !!invoice.qr && /^https?:\/\//.test(invoice.qr);

  return (
    <Card className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="rounded-full bg-[var(--color-warning-bg)] px-2.5 py-0.5 text-xs font-bold text-[var(--color-warning-fg)]">Menunggu pembayaran</span>
        <span className="font-display text-xl font-bold">{formatRupiah(invoice.amount)}</span>
      </div>

      {expired ? (
        <div className="rounded-lg border border-[var(--color-danger)]/30 bg-[var(--color-danger-bg)] p-3 text-sm text-[var(--color-danger-fg)]">
          Waktu pembayaran habis. Silakan buat pembayaran baru.
        </div>
      ) : invoice.method === "qris" && invoice.qr ? (
        <div className="flex flex-col items-center gap-2">
          {isUrl ? (
            <ZoomableImage
              src={invoice.qr}
              alt="QRIS"
              className="h-56 w-56 rounded-lg border border-[var(--color-border)] bg-white object-contain p-2"
            />
          ) : (
            <button
              type="button"
              onClick={() => setQrZoomOpen(true)}
              className="group relative cursor-zoom-in rounded-lg border border-[var(--color-border)] bg-white p-3 transition-shadow hover:shadow-token-md"
              aria-label="Perbesar QRIS"
              title="Klik untuk memperbesar"
            >
              <QRCodeSVG value={invoice.qr} size={220} />
              <span className="pointer-events-none absolute bottom-1.5 right-1.5 flex h-6 w-6 items-center justify-center rounded-md bg-black/55 text-white opacity-80 transition-opacity group-hover:opacity-100">
                <svg viewBox="0 0 20 20" fill="currentColor" className="h-4 w-4">
                  <path fillRule="evenodd" d="M9 3.5a5.5 5.5 0 1 0 0 11 5.5 5.5 0 0 0 0-11ZM2 9a7 7 0 1 1 12.452 4.391l3.328 3.329a.75.75 0 1 1-1.06 1.06l-3.329-3.328A7 7 0 0 1 2 9Zm7-3a.75.75 0 0 1 .75.75v1.5h1.5a.75.75 0 0 1 0 1.5h-1.5v1.5a.75.75 0 0 1-1.5 0v-1.5h-1.5a.75.75 0 0 1 0-1.5h1.5v-1.5A.75.75 0 0 1 9 6Z" clipRule="evenodd" />
                </svg>
              </span>
            </button>
          )}
          <p className="text-center text-xs text-[var(--color-text-muted)]">Klik QRIS untuk perbesar, lalu scan pakai m-banking / e-wallet apa pun (GoPay, OVO, DANA, ShopeePay, dll).</p>
          {!isUrl && (
            <Modal open={qrZoomOpen} onClose={() => setQrZoomOpen(false)} size="sm" title="Scan QRIS">
              <div className="flex flex-col items-center gap-3">
                <div className="rounded-lg border border-[var(--color-border)] bg-white p-4">
                  <QRCodeSVG value={invoice.qr} size={320} />
                </div>
                <p className="text-center text-sm font-bold">{formatRupiah(invoice.amount)}</p>
              </div>
            </Modal>
          )}
        </div>
      ) : invoice.paymentNo ? (
        <div className="space-y-1 rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] p-4 text-center">
          <p className="text-xs uppercase tracking-wider text-[var(--color-text-muted)]">Virtual Account {invoice.channel?.toUpperCase() ?? ""}</p>
          <p className="font-mono text-2xl font-bold tracking-wide">{invoice.paymentNo}</p>
          <p className="text-xs text-[var(--color-text-muted)]">Transfer tepat {formatRupiah(invoice.amount)} ke nomor VA di atas.</p>
        </div>
      ) : (
        <p className="text-sm text-[var(--color-text-muted)]">Menyiapkan instruksi pembayaran…</p>
      )}

      {invoice.expiredAt && !expired && (
        <p className="text-center text-xs text-[var(--color-text-muted)]">
          Berlaku hingga {new Date(invoice.expiredAt).toLocaleString("id-ID", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}
        </p>
      )}

      <div className="flex flex-wrap items-center justify-center gap-3 border-t border-[var(--color-border)] pt-4">
        {!expired && (
          <>
            <span className="inline-flex items-center gap-1.5 text-xs text-[var(--color-text-muted)]">
              <span className="h-2 w-2 animate-pulse rounded-full bg-[var(--color-success-fg)]" /> Menunggu pembayaran otomatis…
            </span>
            <Button type="button" variant="secondary" size="sm" loading={checking} onClick={() => check(true)}>
              Cek status
            </Button>
          </>
        )}
        <Button type="button" variant="ghost" size="sm" onClick={onCancel} loading={canceling}>
          {expired ? "Buat pembayaran baru" : "Batal"}
        </Button>
      </div>
    </Card>
  );
}

function MayarInvoicePanel({
  invoice,
  onDone,
  onCancel,
  canceling,
}: {
  invoice: MayarPaymentInvoice;
  onDone: () => void;
  onCancel: () => void;
  canceling: boolean;
}) {
  const toast = useToast();
  const [checking, setChecking] = useState(false);
  const [expired, setExpired] = useState(false);

  const check = useCallback(
    async (manual: boolean): Promise<void> => {
      if (manual) setChecking(true);
      try {
        const s = await getMayarPaymentStatus(invoice.requestId);
        if (s.status === "approved") {
          toast.success("Pembayaran diterima! Paket kamu sudah aktif. 🎉");
          onDone();
          return;
        }
        if (s.status === "expired" || s.status === "canceled") {
          setExpired(true);
          return;
        }
        if (manual) toast.error("Belum ada pembayaran masuk. Coba lagi setelah membayar.");
      } finally {
        if (manual) setChecking(false);
      }
    },
    [invoice.requestId, toast, onDone]
  );

  useEffect(() => {
    let alive = true;
    const t = setInterval(() => {
      if (alive) void check(false);
    }, 5000);
    return () => {
      alive = false;
      clearInterval(t);
    };
  }, [check]);

  return (
    <Card className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="rounded-full bg-[var(--color-warning-bg)] px-2.5 py-0.5 text-xs font-bold text-[var(--color-warning-fg)]">Menunggu pembayaran</span>
        <span className="font-display text-xl font-bold">{formatRupiah(invoice.amount)}</span>
      </div>

      {expired ? (
        <div className="rounded-lg border border-[var(--color-danger)]/30 bg-[var(--color-danger-bg)] p-3 text-sm text-[var(--color-danger-fg)]">
          Waktu pembayaran habis. Silakan buat pembayaran baru.
        </div>
      ) : (
        <div className="flex flex-col items-center gap-3 py-2">
          <p className="text-center text-sm text-[var(--color-text-muted)]">Klik tombol di bawah untuk menyelesaikan pembayaran di halaman aman Mayar.</p>
          <a href={invoice.link} target="_blank" rel="noopener noreferrer">
            <Button type="button">Buka halaman pembayaran →</Button>
          </a>
        </div>
      )}

      {invoice.expiredAt && !expired && (
        <p className="text-center text-xs text-[var(--color-text-muted)]">
          Berlaku hingga {new Date(invoice.expiredAt).toLocaleString("id-ID", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}
        </p>
      )}

      <div className="flex flex-wrap items-center justify-center gap-3 border-t border-[var(--color-border)] pt-4">
        {!expired && (
          <>
            <span className="inline-flex items-center gap-1.5 text-xs text-[var(--color-text-muted)]">
              <span className="h-2 w-2 animate-pulse rounded-full bg-[var(--color-success-fg)]" /> Menunggu pembayaran otomatis…
            </span>
            <Button type="button" variant="secondary" size="sm" loading={checking} onClick={() => check(true)}>
              Cek status
            </Button>
          </>
        )}
        <Button type="button" variant="ghost" size="sm" onClick={onCancel} loading={canceling}>
          {expired ? "Buat pembayaran baru" : "Batal"}
        </Button>
      </div>
    </Card>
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
