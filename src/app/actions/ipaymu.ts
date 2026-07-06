"use server";

import { revalidatePath } from "next/cache";
import { headers } from "next/headers";
import { createServiceClient } from "@/lib/supabase/server";
import { getAuthUser } from "@/lib/auth";
import { requireTenantManager, validPlansFor } from "@/lib/subscription-shared";
import { activateSubscriptionRequest } from "@/lib/services/subscription-activate";
import { getPricingConfig } from "@/app/actions/pricing";
import { computePlanPrice } from "@/lib/marketing";
import { consumeRateLimit, getClientIpFromHeaders } from "@/lib/security/rate-limit";
import { isIpaymuEnabled, createDirectPayment, getTransaction, type IpaymuMethod } from "@/lib/ipaymu";
import type { InstitutionPlan } from "@/types";

/** Apakah fitur pembayaran otomatis (iPaymu) aktif (kredensial env tersedia). */
export async function ipaymuEnabled(): Promise<boolean> {
  return isIpaymuEnabled();
}

async function getOrigin(): Promise<string> {
  const h = await headers();
  const proto = h.get("x-forwarded-proto") ?? "https";
  const host = h.get("x-forwarded-host") ?? h.get("host") ?? "localhost:3000";
  return `${proto}://${host}`;
}

export interface GatewayInvoice {
  requestId: string;
  method: IpaymuMethod;
  channel: string | null;
  paymentNo: string | null; // nomor VA (bila VA)
  qr: string | null; // QR string/URL (bila QRIS)
  amount: number;
  expiredAt: string | null;
}

/**
 * Buat invoice pembayaran otomatis (Direct API): QRIS atau VA. Menyimpan
 * subscription_requests (pending, provider ipaymu) lalu memanggil iPaymu untuk
 * mendapatkan QR/VA yang ditampilkan di dalam app.
 */
export async function createGatewayPayment(input: {
  plan: InstitutionPlan;
  durationMonths: number;
  method: IpaymuMethod;
  channel?: string;
}): Promise<{ invoice?: GatewayInvoice; error?: string }> {
  const guard = await requireTenantManager();
  if (!guard.ok) return { error: guard.error };
  if (!isIpaymuEnabled()) return { error: "Pembayaran otomatis belum aktif. Hubungi admin platform." };

  const ip = getClientIpFromHeaders(await headers());
  const lim = await consumeRateLimit({ scope: "ipaymu_create_ip", identifier: ip, maxAttempts: 20, windowSeconds: 3600, blockSeconds: 1800 });
  if (!lim.allowed) return { error: `Terlalu banyak percobaan. Coba lagi ~${lim.retryAfterSeconds ?? 1800} detik.` };

  if (!validPlansFor(guard.institutionType).includes(input.plan)) return { error: "Paket tidak valid untuk diajukan." };
  if (input.method !== "qris" && input.method !== "va") return { error: "Metode pembayaran tidak valid." };

  const pricing = await getPricingConfig();
  const months = Math.trunc(Number(input.durationMonths) || 0);
  if (!pricing.durations.some((d) => d.months === months)) return { error: "Durasi tidak valid." };

  const tier = pricing.plans.find((p) => p.id === input.plan);
  const { total } = computePlanPrice(tier?.monthly ?? null, months, pricing.durations);
  const amount = total ?? 0; // fee diserap → tagih persis harga paket
  if (amount <= 0) return { error: "Paket ini tidak bisa dibayar otomatis. Silakan hubungi kami." };

  const svc = createServiceClient();

  // Bersihkan invoice gateway 'pending' lama (mis. QR kedaluwarsa) agar tak menabrak
  // unique-one-pending. Abaikan error (kolom belum ada → tak ada invoice gateway).
  try {
    await svc
      .from("subscription_requests")
      .update({ status: "canceled" })
      .eq("institution_id", guard.institutionId)
      .eq("status", "pending")
      .eq("payment_provider", "ipaymu");
  } catch {
    /* ignore */
  }

  // Buat baris permintaan (pending, provider ipaymu).
  const { data: row, error: insErr } = await svc
    .from("subscription_requests")
    .insert({
      institution_id: guard.institutionId,
      plan: input.plan,
      duration_months: months,
      amount,
      method: `ipaymu:${input.method}`,
      status: "pending",
      requested_by: guard.userId,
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

  // Info pembeli untuk iPaymu.
  const auth = await getAuthUser();
  const { data: prof } = await svc.from("profiles").select("phone").eq("id", guard.userId).maybeSingle();
  const buyerPhone = ((prof as { phone?: string | null } | null)?.phone || "08000000000").replace(/[^0-9+]/g, "") || "08000000000";

  const origin = await getOrigin();
  const pay = await createDirectPayment({
    amount,
    method: input.method,
    channel: input.method === "va" ? input.channel : undefined,
    referenceId: row.id,
    notifyUrl: `${origin}/api/ipaymu/callback`,
    buyerName: guard.name,
    buyerEmail: auth?.email || "noreply@ujiancbt.space",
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

export interface GatewayStatus {
  status: "pending" | "approved" | "expired" | "canceled" | "rejected" | "unknown";
  paid: boolean;
}

/**
 * Cek status invoice untuk polling UI. Sebagai safety-net (bila webhook telat),
 * bila iPaymu sudah LUNAS langsung diaktifkan dari sini juga (idempotent).
 */
export async function getGatewayPaymentStatus(requestId: string): Promise<GatewayStatus> {
  const guard = await requireTenantManager();
  if (!guard.ok || !requestId) return { status: "unknown", paid: false };

  const svc = createServiceClient();
  const { data: req } = await svc
    .from("subscription_requests")
    .select("id, institution_id, status, amount, duration_months, plan, method, payment_ref")
    .eq("id", requestId)
    .maybeSingle();
  const r = req as
    | { id: string; institution_id: string; status: string; amount: number | string | null; duration_months: number | string | null; plan: string; method: string | null; payment_ref: string | null }
    | null;
  if (!r || r.institution_id !== guard.institutionId) return { status: "unknown", paid: false };

  if (r.status === "approved") return { status: "approved", paid: true };
  if (r.status !== "pending") return { status: r.status as GatewayStatus["status"], paid: false };

  // Safety-net: tanya iPaymu langsung (memakai payment_ref milik server sendiri,
  // bukan input klien); bila lunas & valid → aktifkan (idempotent via klaim atomik
  // di activateSubscriptionRequest).
  if (r.payment_ref) {
    const trx = await getTransaction(r.payment_ref);
    if (trx.ok && trx.data.paid) {
      const expected = Number(r.amount) || 0;
      const amountOk = expected > 0 && Math.abs(trx.data.amount - expected) <= 1;
      const refOk = trx.data.referenceId === r.id;
      if (amountOk && refOk) {
        const res = await activateSubscriptionRequest(svc, r, { amount: expected, method: r.method || "ipaymu", actorUserId: null, auto: true });
        if (res.success) {
          revalidatePath("/admin/langganan");
          return { status: "approved", paid: true };
        }
      }
    }
  }
  return { status: "pending", paid: false };
}
