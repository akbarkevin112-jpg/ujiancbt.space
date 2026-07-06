"use server";

import { revalidatePath } from "next/cache";
import { headers } from "next/headers";
import { createServiceClient } from "@/lib/supabase/server";
import { getAuthUser } from "@/lib/auth";
import { requireTenantManager } from "@/lib/subscription-shared";
import { activateSubscriptionRequest } from "@/lib/services/subscription-activate";
import { createGatewayInvoice, type GatewayInvoice } from "@/lib/services/gateway-payment";
import { getClientIpFromHeaders } from "@/lib/security/rate-limit";
import { isIpaymuEnabled, getTransaction, type IpaymuMethod } from "@/lib/ipaymu";
import type { InstitutionPlan } from "@/types";

export type { GatewayInvoice };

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

/**
 * Buat invoice pembayaran otomatis (Direct API): QRIS atau VA, untuk pengguna
 * yang sedang login (sesi web /admin/langganan). Guard sesi di sini; logika inti
 * (validasi, insert, panggil iPaymu) ada di lib/services/gateway-payment.ts —
 * dipakai bersama endpoint internal /api/internal/sales/create-payment-link.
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

  const svc = createServiceClient();
  const ip = getClientIpFromHeaders(await headers());
  const auth = await getAuthUser();
  const { data: prof } = await svc.from("profiles").select("phone").eq("id", guard.userId).maybeSingle();
  const buyerPhone = (prof as { phone?: string | null } | null)?.phone || "";

  return createGatewayInvoice(svc, {
    institutionId: guard.institutionId,
    institutionType: guard.institutionType,
    plan: input.plan,
    durationMonths: input.durationMonths,
    method: input.method,
    channel: input.channel,
    buyerName: guard.name,
    buyerEmail: auth?.email || "noreply@ujiancbt.space",
    buyerPhone,
    requestedBy: guard.userId,
    origin: await getOrigin(),
    rateLimitScope: "ipaymu_create_ip",
    rateLimitIdentifier: ip,
  });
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
