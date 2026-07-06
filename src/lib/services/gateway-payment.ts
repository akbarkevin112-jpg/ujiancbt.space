// Inti pembuatan invoice pembayaran gateway (iPaymu) — dipakai bersama oleh:
//  - createGatewayPayment (server action, sesi web tenant manager) di actions/ipaymu.ts
//  - endpoint internal /api/internal/sales/create-payment-link (dipanggil AI Admin/n8n)
// Modul biasa (BUKAN "use server") agar bisa diimpor route handler & server action.
//
// CATATAN KEAMANAN: modul ini HANYA membuat invoice 'pending'. Aktivasi paket
// (mengubah institutions.status jadi 'active') tetap eksklusif lewat webhook
// /api/ipaymu/callback (activateSubscriptionRequest) yang sudah diperkeras —
// tidak ada jalur baru untuk mengaktifkan paket tanpa pembayaran tervalidasi.

import { createServiceClient } from "@/lib/supabase/server";
import { validPlansFor } from "@/lib/subscription-shared";
import { getPricingConfig } from "@/app/actions/pricing";
import { computePlanPrice } from "@/lib/marketing";
import { consumeRateLimit } from "@/lib/security/rate-limit";
import { createDirectPayment, type IpaymuMethod } from "@/lib/ipaymu";
import type { InstitutionPlan } from "@/types";

type Svc = ReturnType<typeof createServiceClient>;

export interface GatewayInvoice {
  requestId: string;
  method: IpaymuMethod;
  channel: string | null;
  paymentNo: string | null; // nomor VA (bila VA)
  qr: string | null; // QR string/URL (bila QRIS)
  amount: number;
  expiredAt: string | null;
}

export interface CreateGatewayInvoiceInput {
  institutionId: string;
  institutionType: "school" | "individual";
  plan: InstitutionPlan;
  durationMonths: number;
  method: IpaymuMethod;
  channel?: string;
  buyerName: string;
  buyerEmail: string;
  buyerPhone: string;
  /** null bila dibuat otomatis (mis. AI Admin), bukan aksi user login. */
  requestedBy: string | null;
  /** Origin untuk notifyUrl webhook (mis. https://ujiancbt.space). */
  origin: string;
  /** Scope & identifier rate-limit — beda antara sesi web (per-IP) vs pemanggil internal (per-institusi). */
  rateLimitScope: string;
  rateLimitIdentifier: string;
}

/** Buat invoice pembayaran otomatis (Direct API): QRIS atau VA. */
export async function createGatewayInvoice(
  svc: Svc,
  input: CreateGatewayInvoiceInput
): Promise<{ invoice?: GatewayInvoice; error?: string }> {
  const lim = await consumeRateLimit({
    scope: input.rateLimitScope,
    identifier: input.rateLimitIdentifier,
    maxAttempts: 20,
    windowSeconds: 3600,
    blockSeconds: 1800,
  });
  if (!lim.allowed) return { error: `Terlalu banyak percobaan. Coba lagi ~${lim.retryAfterSeconds ?? 1800} detik.` };

  if (!validPlansFor(input.institutionType).includes(input.plan)) return { error: "Paket tidak valid untuk diajukan." };
  if (input.method !== "qris" && input.method !== "va") return { error: "Metode pembayaran tidak valid." };

  const pricing = await getPricingConfig();
  const months = Math.trunc(Number(input.durationMonths) || 0);
  if (!pricing.durations.some((d) => d.months === months)) return { error: "Durasi tidak valid." };

  const tier = pricing.plans.find((p) => p.id === input.plan);
  const { total } = computePlanPrice(tier?.monthly ?? null, months, pricing.durations);
  const amount = total ?? 0; // fee diserap → tagih persis harga paket
  if (amount <= 0) return { error: "Paket ini tidak bisa dibayar otomatis. Silakan hubungi kami." };

  // Bersihkan invoice gateway 'pending' lama (mis. QR kedaluwarsa) agar tak menabrak
  // unique-one-pending. Abaikan error (kolom belum ada → tak ada invoice gateway).
  try {
    await svc
      .from("subscription_requests")
      .update({ status: "canceled" })
      .eq("institution_id", input.institutionId)
      .eq("status", "pending")
      .eq("payment_provider", "ipaymu");
  } catch {
    /* ignore */
  }

  // Buat baris permintaan (pending, provider ipaymu).
  const { data: row, error: insErr } = await svc
    .from("subscription_requests")
    .insert({
      institution_id: input.institutionId,
      plan: input.plan,
      duration_months: months,
      amount,
      method: `ipaymu:${input.method}`,
      status: "pending",
      requested_by: input.requestedBy,
      payment_provider: "ipaymu",
      payment_method: input.method,
      payment_channel: input.channel || input.method,
    })
    .select("id")
    .single();
  if (insErr || !row) {
    if (insErr?.code === "42703") return { error: "Fitur pembayaran otomatis belum aktif. Jalankan migration_ipaymu.sql." };
    if (insErr?.code === "23505") return { error: "Masih ada permintaan yang menunggu. Selesaikan/batalkan dulu." };
    if (insErr?.code === "42P01") return { error: "Fitur langganan belum aktif. Jalankan migration_subscription.sql." };
    return { error: "Gagal membuat invoice pembayaran." };
  }

  const buyerPhone = (input.buyerPhone || "08000000000").replace(/[^0-9+]/g, "") || "08000000000";

  const pay = await createDirectPayment({
    amount,
    method: input.method,
    channel: input.method === "va" ? input.channel : undefined,
    referenceId: row.id,
    notifyUrl: `${input.origin}/api/ipaymu/callback`,
    buyerName: input.buyerName,
    buyerEmail: input.buyerEmail || "noreply@ujiancbt.space",
    buyerPhone,
    expiredHours: 24,
  });
  if (!pay.ok) {
    // rollback baris agar tak menyangkut sebagai pending.
    await svc.from("subscription_requests").update({ status: "canceled" }).eq("id", row.id);
    return { error: pay.error };
  }

  const expiredAt = (() => {
    if (pay.data.expiredAt) {
      const t = new Date(pay.data.expiredAt.replace(" ", "T"));
      if (!Number.isNaN(t.getTime())) return t.toISOString();
    }
    return new Date(Date.now() + 24 * 3600_000).toISOString();
  })();

  await svc
    .from("subscription_requests")
    .update({
      payment_ref: pay.data.trxId,
      payment_no: pay.data.paymentNo,
      payment_qr: pay.data.qr,
      payment_channel: pay.data.channel || input.channel || input.method,
      payment_expired_at: expiredAt,
    })
    .eq("id", row.id);

  return {
    invoice: {
      requestId: row.id,
      method: input.method,
      channel: pay.data.channel,
      paymentNo: pay.data.paymentNo,
      qr: pay.data.qr,
      amount,
      expiredAt,
    },
  };
}
