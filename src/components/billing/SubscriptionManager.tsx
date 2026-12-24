"use client";

import { useCallback, useEffect, useMemo, useState, useTransition, type TransitionStartFunction } from "react";
import { useRouter } from "next/navigation";
import clsx from "clsx";
import Button from "@/components/ui/button";
import Badge from "@/components/ui/badge";
import Icon from "@/components/ui/icon";
import ZoomableImage from "@/components/ui/ZoomableImage";
import { useToast } from "@/components/ui/toast";
import { formatRupiah, computePlanPrice, durationDiscount, type PlanTier } from "@/lib/marketing";
import CustomMonthsPicker from "@/components/billing/CustomMonthsPicker";
import { buildWaLink } from "@/lib/whatsapp";
import type { PaymentConfig } from "@/lib/payment-config";
import type { SubscriptionRequest, SubscriptionRequestStatus, InstitutionPlan } from "@/types";
import { cancelSubscriptionRequest, type SubscriptionContext } from "@/app/actions/subscription";
import { createMayarPayment, getMayarPaymentStatus } from "@/app/actions/mayar";
import type { MayarPaymentInvoice } from "@/lib/services/mayar-payment";

function waMessage(school: string, planName: string, months: number, amount: number, ref?: string): string {
  const rp = amount > 0 ? ` senilai ${formatRupiah(amount)}` : "";
  const r = ref ? ` (ref: ${ref.slice(0, 8)})` : "";
  return `Halo, saya dari ${school}. Saya ingin berlangganan paket ${planName} untuk ${months} bulan${rp}${r}. Mohon konfirmasi pembayarannya. Terima kasih.`;
}

function PaymentInstructions({ payment }: { payment: PaymentConfig }) {
  const hasAny = payment.banks.length > 0 || payment.qrisImageUrl || payment.ewallets.length > 0;
  const rows = [
    ...payment.banks.map((b) => ({ name: b.bank, number: b.accountNumber, holder: b.accountName })),
    ...payment.ewallets.map((w) => ({ name: w.provider, number: w.number, holder: w.name })),
  ];
  return (
    <div className="rounded-[var(--radius-md)] border border-[var(--color-border-light)] p-4">
      <p className="text-[15px] font-semibold">Cara pembayaran</p>
      {payment.instructions && (
        <p className="mt-1 whitespace-pre-line text-sm text-[var(--color-text-muted)]">{payment.instructions}</p>
      )}
      {!hasAny && (
        <p className="mt-1 text-sm text-[var(--color-text-muted)]">
          Detail rekening belum disetel. Silakan langsung konfirmasi lewat WhatsApp.
        </p>
      )}
      {rows.length > 0 && (
        <dl className="mt-2">
          {rows.map((r, i) => (
            <div key={i} className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5 border-t border-[var(--color-border)] py-2 text-[15px] first:border-t-0">
              <dt className="font-medium">{r.name}</dt>
              <dd className="text-right">
                <span className="font-mono tracking-wide">{r.number}</span>
                <span className="block text-[13px] text-[var(--color-text-muted)]">a.n. {r.holder}</span>
              </dd>
            </div>
          ))}
        </dl>
      )}
      {payment.qrisImageUrl && (
        <div className="mt-3 flex flex-col items-center gap-1">
          <ZoomableImage
            src={payment.qrisImageUrl}
            alt="QRIS"
            className="h-44 w-44 rounded-[var(--radius-md)] border border-[var(--color-border)] bg-white object-contain"
          />
          <span className="text-[13px] text-[var(--color-text-muted)]">Klik QRIS untuk memperbesar, lalu pindai dari m-banking atau e-wallet.</span>
        </div>
      )}
    </div>
  );
}

const STATUS_BADGE: Record<SubscriptionRequestStatus, { label: string; variant: "success" | "warning" | "danger" | "neutral" }> = {
  approved: { label: "Lunas", variant: "success" },
  pending: { label: "Menunggu pembayaran", variant: "warning" },
  rejected: { label: "Ditolak", variant: "danger" },
  canceled: { label: "Dibatalkan", variant: "neutral" },
  expired: { label: "Kedaluwarsa", variant: "neutral" },
};

const CARD = "rounded-[var(--radius-lg)] border border-[var(--color-border-light)] bg-[var(--color-surface)]";

function formatDate(value: string, withYear = true) {
  return new Date(value).toLocaleDateString("id-ID", { day: "numeric", month: "short", ...(withYear ? { year: "numeric" } : {}) });
}

export default function SubscriptionManager({ ctx }: { ctx: SubscriptionContext }) {
  const toast = useToast();
  const router = useRouter();
  const [pending, startTransition] = useTransition();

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
  // Durasi custom: pelanggan tentukan jumlah bulan sendiri (mis. 2, 4, 5 bulan).
  const [customMonths, setCustomMonths] = useState(false);

  const tier = selectablePlans.find((p) => p.id === planId) ?? selectablePlans[0];
  const { perMonth, total } = computePlanPrice(tier?.monthly ?? null, months, pricing.durations);
  const amount = total ?? 0;
  const durDiscount = durationDiscount(months, pricing.durations);

  const [mayarInvoice, setMayarInvoice] = useState<MayarPaymentInvoice | null>(null);

  // Invoice Mayar yang masih pending dari server. payment_qr dipakai kembali untuk
  // menyimpan link checkout (bukan string QR) -- lihat lib/services/mayar-payment.ts.
  // Waktu buka halaman, diambil sekali (render harus murni).
  const [openedAt] = useState(() => Date.now());
  const serverMayarInvoice = useMemo<MayarPaymentInvoice | null>(() => {
    const p = ctx.pending;
    if (!p || p.payment_provider !== "mayar") return null;
    if (!p.payment_qr) return null;
    if (p.payment_expired_at && new Date(p.payment_expired_at).getTime() <= openedAt) return null;
    return {
      requestId: p.id,
      link: p.payment_qr,
      amount: p.amount,
      expiredAt: p.payment_expired_at ?? null,
    };
  }, [ctx.pending, openedAt]);

  const activeMayarInvoice = mayarInvoice ?? serverMayarInvoice;
  // Apa pun yang bukan invoice Mayar yang masih hidup (termasuk baris manual, atau sisa
  // baris provider lama yang sudah tidak dipakai) ditangani lewat kartu generik + tombol
  // batal -- tidak perlu penanganan khusus per-provider di sini.
  const manualPending = ctx.pending && ctx.pending.payment_provider !== "mayar" ? ctx.pending : null;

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

  const waContact = buildWaLink(payment.whatsappNumber, `Halo, saya dari ${institutionName} ingin berlangganan Ujian CBT.`);
  const baseTotal = (tier?.monthly ?? 0) * months;
  const saved = Math.max(0, baseTotal - amount);

  if (!ctx.supported) {
    return (
      <section className={clsx(CARD, "p-5 sm:p-6")}>
        <h2 className="text-lg font-semibold">Langganan online belum aktif</h2>
        <p className="mt-0.5 text-[15px] text-[var(--color-text-muted)]">Untuk berlangganan, hubungi kami lewat WhatsApp.</p>
        <a href={waContact} target="_blank" rel="noopener noreferrer" className="mt-4 inline-block">
          <Button>Hubungi lewat WhatsApp</Button>
        </a>
      </section>
    );
  }

  const radioCard = (active: boolean) =>
    clsx(
      "flex w-full items-start gap-3 rounded-[var(--radius-md)] border p-3.5 text-left transition-colors",
      active
        ? "border-[var(--color-primary)] bg-[var(--color-info-bg)] ring-1 ring-[var(--color-primary)]"
        : "border-[var(--color-border-light)] hover:bg-[var(--color-surface-hover)]"
    );
  const dot = (active: boolean) => (
    <span
      aria-hidden="true"
      className={clsx(
        "mt-0.5 flex h-[18px] w-[18px] shrink-0 items-center justify-center rounded-full border-2",
        active ? "border-[var(--color-primary)]" : "border-[var(--color-border-light)]"
      )}
    >
      {active && <span className="h-2 w-2 rounded-full bg-[var(--color-primary)]" />}
    </span>
  );

  return (
    <div className="space-y-5">
      {plan && <CurrentPlanCard plan={plan} individual={ctx.institutionType === "individual"} usage={ctx.usage} />}

      {activeMayarInvoice ? (
        <MayarInvoicePanel
          invoice={activeMayarInvoice}
          onDone={clearInvoice}
          onCancel={() => cancelGatewayInvoice(activeMayarInvoice.requestId)}
          canceling={pending}
        />
      ) : manualPending ? (
        <PendingCard req={manualPending} ctx={ctx} pending={pending} startTransition={startTransition} toast={toast} router={router} />
      ) : !ctx.mayarEnabled ? (
        <section className={clsx(CARD, "p-5 sm:p-6")}>
          <h2 className="text-lg font-semibold">Pembayaran otomatis belum aktif</h2>
          <p className="mt-0.5 text-[15px] text-[var(--color-text-muted)]">Untuk berlangganan, hubungi kami lewat WhatsApp.</p>
          <a href={waContact} target="_blank" rel="noopener noreferrer" className="mt-4 inline-block">
            <Button>Hubungi lewat WhatsApp</Button>
          </a>
        </section>
      ) : (
        <section className={clsx(CARD, "p-5 sm:p-6")}>
          <h2 className="text-lg font-semibold">Perpanjang atau ganti paket</h2>
          <div className="mt-4 grid gap-6 lg:grid-cols-[minmax(0,1.7fr)_minmax(0,1fr)] lg:items-start">
            <div className="min-w-0">
              <p className="text-[15px] font-semibold">1. Pilih paket</p>
              <div role="radiogroup" aria-label="Paket" className="mt-2 grid gap-2.5 sm:grid-cols-2 xl:grid-cols-3">
                {selectablePlans.map((p) => {
                  const active = planId === p.id;
                  return (
                    <button
                      key={p.id}
                      type="button"
                      role="radio"
                      aria-checked={active}
                      onClick={() => setPlanId(p.id)}
                      className={radioCard(active)}
                    >
                      {dot(active)}
                      <span className="min-w-0">
                        <span className="block font-semibold">{p.name}</span>
                        <span className="mt-0.5 block">
                          <strong className="text-lg">{formatRupiah(p.monthly ?? 0)}</strong>
                          <span className="text-[13px] text-[var(--color-text-muted)]"> /bulan</span>
                        </span>
                        <span className="mt-0.5 block text-[13px] text-[var(--color-text-muted)]">{p.tagline}</span>
                      </span>
                    </button>
                  );
                })}
                {customPlan && (
                  <a
                    href={buildWaLink(payment.whatsappNumber, `Halo, saya dari ${institutionName} tertarik paket ${customPlan.name}.`)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className={radioCard(false)}
                  >
                    <Icon name="whatsapp" size={18} className="mt-0.5 shrink-0 text-[var(--color-text-muted)]" />
                    <span className="min-w-0">
                      <span className="block font-semibold">{customPlan.name}</span>
                      <span className="mt-0.5 block text-lg font-semibold">Custom</span>
                      <span className="mt-0.5 block text-[13px] text-[var(--color-text-muted)]">{customPlan.tagline} Hubungi kami.</span>
                    </span>
                  </a>
                )}
              </div>

              <p className="mt-5 text-[15px] font-semibold">2. Pilih durasi</p>
              <div role="radiogroup" aria-label="Durasi" className="mt-2 grid grid-cols-3 gap-2 sm:grid-cols-5">
                {pricing.durations.map((d) => {
                  const active = !customMonths && months === d.months;
                  return (
                    <button
                      key={d.months}
                      type="button"
                      role="radio"
                      aria-checked={active}
                      onClick={() => {
                        setCustomMonths(false);
                        setMonths(d.months);
                      }}
                      className={clsx(radioCard(active), "justify-center px-2 py-2.5 text-center")}
                    >
                      <span className="min-w-0">
                        <span className="block font-semibold">{d.label.toLowerCase()}</span>
                        <span
                          className={clsx(
                            "block text-[13px]",
                            d.discount > 0 ? "font-semibold text-[var(--color-success-fg)]" : "text-[var(--color-text-muted)]"
                          )}
                        >
                          {d.discount > 0 ? `hemat ${Math.round(d.discount * 100)}%` : "harga normal"}
                        </span>
                      </span>
                    </button>
                  );
                })}
              </div>
              {customMonths ? (
                <div className="mt-3 rounded-[var(--radius-md)] border border-[var(--color-border-light)] p-3">
                  <CustomMonthsPicker value={months} onChange={setMonths} durations={pricing.durations} />
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setCustomMonths(true)}
                  className="mt-2.5 text-sm font-medium text-[var(--color-primary-light)] hover:underline"
                >
                  Atau tentukan jumlah bulan sendiri
                </button>
              )}
            </div>

            <div className="rounded-[var(--radius-md)] border border-[var(--color-border-light)] bg-[var(--color-surface-hover)] p-5">
              <p className="font-semibold">Ringkasan</p>
              <dl className="mt-2 text-[15px]">
                <div className="flex justify-between gap-3 py-1.5">
                  <dt className="text-[var(--color-text-muted)]">
                    {tier?.name ?? "Paket"} × {months} bulan
                  </dt>
                  <dd className="font-medium tabular-nums">{formatRupiah(baseTotal)}</dd>
                </div>
                {durDiscount > 0 && saved > 0 && (
                  <div className="flex justify-between gap-3 py-1.5">
                    <dt className="text-[var(--color-text-muted)]">Hemat {Math.round(durDiscount * 100)}%</dt>
                    <dd className="font-medium tabular-nums text-[var(--color-success-fg)]">−{formatRupiah(saved)}</dd>
                  </div>
                )}
                <div className="mt-1.5 flex items-baseline justify-between gap-3 border-t border-[var(--color-border-light)] pt-3">
                  <dt className="text-[var(--color-text-muted)]">Total bayar</dt>
                  <dd className="text-xl font-semibold tabular-nums">{formatRupiah(amount)}</dd>
                </div>
              </dl>
              {months > 1 && perMonth != null && (
                <p className="mt-1 text-right text-[13px] text-[var(--color-text-muted)]">setara {formatRupiah(perMonth)} /bulan</p>
              )}
              <Button type="button" onClick={createMayar} loading={pending} disabled={!tier || amount <= 0} className="mt-4 w-full">
                Bayar sekarang
              </Button>
              <p className="mt-2.5 text-[13px] text-[var(--color-text-muted)]">
                Dibayar di halaman pembayaran aman milik Mayar. Paket aktif otomatis begitu pembayaran diterima.
              </p>
            </div>
          </div>
        </section>
      )}

      {ctx.recent.length > 0 && <PaymentHistory recent={ctx.recent} plans={pricing.plans} />}
    </div>
  );
}

type Meter = { label: string; used: number | null; limit: number | null; unit?: string; note?: string };

function UsageMeter({ label, used, limit, unit, note }: Meter) {
  const fmt = (n: number) => n.toLocaleString("id-ID");
  const pct = used != null && limit ? Math.min(100, Math.round((used / limit) * 100)) : null;
  return (
    <div className="min-w-[150px] flex-1">
      <dt className="text-sm text-[var(--color-text-muted)]">{label}</dt>
      <dd className="mt-0.5">
        {used != null ? (
          <>
            <span className="text-xl font-semibold tabular-nums">
              {fmt(used)}
              {unit ? ` ${unit}` : ""}
            </span>
            <span className="text-sm text-[var(--color-text-muted)]">
              {limit != null ? ` / ${fmt(limit)}` : " · tak terbatas"}
              {note ? ` ${note}` : ""}
            </span>
          </>
        ) : (
          <span className="text-xl font-semibold tabular-nums">{limit != null ? fmt(limit) : "Tak terbatas"}</span>
        )}
        {pct != null && (
          <div
            role="progressbar"
            aria-label={label}
            aria-valuenow={pct}
            aria-valuemin={0}
            aria-valuemax={100}
            className="mt-2 h-1.5 overflow-hidden rounded-full bg-[var(--color-border)]"
          >
            <div
              className={clsx("h-full rounded-full", pct >= 90 ? "bg-[var(--color-danger)]" : "bg-[var(--color-primary)]")}
              style={{ width: `${Math.max(pct, used ? 2 : 0)}%` }}
            />
          </div>
        )}
      </dd>
    </div>
  );
}

function CurrentPlanCard({
  plan,
  individual,
  usage,
}: {
  plan: NonNullable<SubscriptionContext["plan"]>;
  individual: boolean;
  usage: SubscriptionContext["usage"];
}) {
  const meters: Meter[] = [
    { label: "Peserta ujian bersamaan", used: usage.activeStudents, limit: plan.limits.maxConcurrentStudents, note: "saat ini" },
    ...(individual ? [] : [{ label: "Akun guru", used: usage.teachers, limit: plan.limits.teacherLimit }]),
    { label: "Soal tersimpan", used: usage.questions, limit: plan.limits.questionLimit, unit: "soal" },
  ];
  return (
    <section className={clsx(CARD, "flex flex-wrap items-center gap-x-10 gap-y-5 p-5 sm:p-6")}>
      <div className="min-w-[220px] flex-1">
        <span className="text-sm text-[var(--color-text-muted)]">Paket aktif</span>
        <p className="mt-0.5 text-[28px] font-semibold leading-tight">{plan.label}</p>
        {plan.isTrial && plan.trialDaysLeft > 0 ? (
          <p className="mt-1 text-sm text-[var(--color-text-muted)]">
            Masa coba tersisa <strong className="text-[var(--color-text)]">{plan.trialDaysLeft} hari</strong>
          </p>
        ) : plan.planExpiresAt && plan.plan !== "gratis" ? (
          <p className="mt-1 text-sm text-[var(--color-text-muted)]">
            Aktif sampai <strong className="text-[var(--color-text)]">{formatDate(plan.planExpiresAt)}</strong>
            {plan.planDaysLeft > 0 ? ` · ${plan.planDaysLeft} hari lagi` : ""}
          </p>
        ) : plan.plan === "gratis" ? (
          <p className="mt-1 text-sm text-[var(--color-text-muted)]">Tanpa batas waktu</p>
        ) : null}
      </div>
      <dl className="flex flex-[2_1_480px] flex-wrap gap-x-8 gap-y-4">
        {meters.map((m) => (
          <UsageMeter key={m.label} {...m} />
        ))}
      </dl>
    </section>
  );
}

function PaymentHistory({ recent, plans }: { recent: SubscriptionRequest[]; plans: SubscriptionContext["pricing"]["plans"] }) {
  return (
    <section className={clsx(CARD, "overflow-hidden")}>
      <div className="px-5 py-4">
        <h2 className="text-lg font-semibold">Riwayat pembayaran</h2>
        <p className="mt-0.5 text-[15px] text-[var(--color-text-muted)]">{recent.length} permintaan terakhir.</p>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[560px] text-left text-[15px]">
          <thead>
            <tr className="border-y border-[var(--color-border)] text-[13px] text-[var(--color-text-muted)]">
              <th scope="col" className="px-5 py-2.5 font-semibold">Tanggal</th>
              <th scope="col" className="px-3 py-2.5 font-semibold">Paket</th>
              <th scope="col" className="px-3 py-2.5 font-semibold">Durasi</th>
              <th scope="col" className="px-3 py-2.5 text-right font-semibold">Jumlah</th>
              <th scope="col" className="px-5 py-2.5 text-right font-semibold">Status</th>
            </tr>
          </thead>
          <tbody>
            {recent.map((r) => {
              const badge = STATUS_BADGE[r.status] ?? STATUS_BADGE.canceled;
              return (
                <tr key={r.id} className="border-b border-[var(--color-border)] last:border-b-0">
                  <td className="whitespace-nowrap px-5 py-3">{formatDate(r.created_at)}</td>
                  <td className="px-3 py-3">{plans.find((p) => p.id === r.plan)?.name ?? r.plan}</td>
                  <td className="whitespace-nowrap px-3 py-3">{r.duration_months} bulan</td>
                  <td className="whitespace-nowrap px-3 py-3 text-right tabular-nums">
                    {r.amount > 0 ? formatRupiah(r.amount) : "—"}
                  </td>
                  <td className="px-5 py-3 text-right">
                    <Badge variant={badge.variant}>{badge.label}</Badge>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </section>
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
          toast.success("Pembayaran diterima. Paket sudah aktif.");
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
    <section className={clsx(CARD, "p-5 sm:p-6")}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <Badge variant={expired ? "neutral" : "warning"}>{expired ? "Waktu pembayaran habis" : "Menunggu pembayaran"}</Badge>
          <p className="mt-2 text-[15px] text-[var(--color-text-muted)]">
            {expired
              ? "Buat pembayaran baru untuk melanjutkan."
              : "Selesaikan pembayaran di halaman aman milik Mayar. Paket aktif otomatis begitu pembayaran diterima."}
          </p>
        </div>
        <span className="text-2xl font-semibold tabular-nums">{formatRupiah(invoice.amount)}</span>
      </div>

      <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-[var(--color-border)] pt-4">
        {!expired && (
          <>
            <a href={invoice.link} target="_blank" rel="noopener noreferrer">
              <Button type="button">Buka halaman pembayaran</Button>
            </a>
            <Button type="button" variant="secondary" loading={checking} onClick={() => check(true)}>
              Cek status
            </Button>
          </>
        )}
        <Button
          type="button"
          variant={expired ? "primary" : "ghost"}
          className={expired ? undefined : "!text-[var(--color-danger-fg)]"}
          onClick={onCancel}
          loading={canceling}
        >
          {expired ? "Buat pembayaran baru" : "Batal"}
        </Button>
        {!expired && (
          <span className="ml-auto inline-flex items-center gap-1.5 text-[13px] text-[var(--color-text-muted)]">
            <span className="h-2 w-2 animate-pulse rounded-full bg-[var(--color-info)]" />
            Status dicek otomatis
            {invoice.expiredAt ? ` · berlaku sampai ${new Date(invoice.expiredAt).toLocaleString("id-ID", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}` : ""}
          </span>
        )}
      </div>
    </section>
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
    <section className={clsx(CARD, "p-5 sm:p-6")}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <Badge variant="warning">Menunggu verifikasi</Badge>
          <p className="mt-2 font-semibold">
            {planName} · {req.duration_months} bulan
          </p>
        </div>
        <span className="text-2xl font-semibold tabular-nums">{req.amount > 0 ? formatRupiah(req.amount) : "Harga menyusul"}</span>
      </div>
      <p className="mt-2 text-[15px] text-[var(--color-text-muted)]">
        Permintaan sudah kami terima. Lakukan pembayaran (bila belum), lalu konfirmasi lewat WhatsApp. Paket aktif setelah
        pembayaran diverifikasi.
      </p>

      <div className="mt-4">
        <PaymentInstructions payment={ctx.payment} />
      </div>

      <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-[var(--color-border)] pt-4">
        <a href={link} target="_blank" rel="noopener noreferrer">
          <Button type="button" icon={<Icon name="whatsapp" size={16} />}>
            Konfirmasi via WhatsApp
          </Button>
        </a>
        <Button type="button" variant="ghost" className="!text-[var(--color-danger-fg)]" loading={pending} onClick={cancel}>
          Batalkan permintaan
        </Button>
      </div>
    </section>
  );
}
