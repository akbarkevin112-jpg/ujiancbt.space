"use server";

import { revalidatePath } from "next/cache";
import { headers } from "next/headers";
import { createServiceClient } from "@/lib/supabase/server";
import { getAuthUser } from "@/lib/auth";
import { requireTenantManager } from "@/lib/subscription-shared";
import { activateSubscriptionRequest } from "@/lib/services/subscription-activate";
import { createMayarInvoice, type MayarPaymentInvoice } from "@/lib/services/mayar-payment";
import { getClientIpFromHeaders } from "@/lib/security/rate-limit";
import { isMayarEnabled, getInvoiceDetail } from "@/lib/mayar";
import type { InstitutionPlan } from "@/types";

// CATATAN: JANGAN "export type { MayarPaymentInvoice }" di sini -- file "use server"
// di versi Next.js ini hanya boleh mengekspor fungsi async; re-export tipe dari modul
// lain membuat transform server-action crash saat runtime (ReferenceError saat module
// evaluation). Konsumen mengimpor tipe ini langsung dari lib/services/mayar-payment.

/** Apakah fitur pembayaran otomatis Mayar aktif (kredensial env tersedia). */
export async function mayarEnabled(): Promise<boolean> {
  return isMayarEnabled();
}

async function getOrigin(): Promise<string> {
  const h = await headers();
  const proto = h.get("x-forwarded-proto") ?? "https";
  const host = h.get("x-forwarded-host") ?? h.get("host") ?? "localhost:3000";
  return `${proto}://${host}`;
}

/**
 * Buat invoice pembayaran Mayar (link checkout) untuk pengguna yang sedang login.
 * Guard sesi di sini; logika inti ada di lib/services/mayar-payment.ts.
 */
export async function createMayarPayment(input: {
  plan: InstitutionPlan;
  durationMonths: number;
}): Promise<{ invoice?: MayarPaymentInvoice; error?: string }> {
  const guard = await requireTenantManager();
  if (!guard.ok) return { error: guard.error };
  if (!isMayarEnabled()) return { error: "Pembayaran otomatis Mayar belum aktif. Hubungi admin platform." };

  const svc = createServiceClient();
  const ip = getClientIpFromHeaders(await headers());
  const auth = await getAuthUser();
  const { data: prof } = await svc.from("profiles").select("phone").eq("id", guard.userId).maybeSingle();
  const buyerPhone = (prof as { phone?: string | null } | null)?.phone || "";

  return createMayarInvoice(svc, {
    institutionId: guard.institutionId,
    institutionType: guard.institutionType,
    plan: input.plan,
    durationMonths: input.durationMonths,
    buyerName: guard.name,
    buyerEmail: auth?.email || "noreply@ujiancbt.space",
    buyerPhone,
    requestedBy: guard.userId,
    origin: await getOrigin(),
    rateLimitScope: "mayar_create_ip",
    rateLimitIdentifier: ip,
  });
}

export interface MayarPaymentStatus {
  status: "pending" | "approved" | "expired" | "canceled" | "rejected" | "unknown";
  paid: boolean;
}

/**
 * Cek status invoice untuk polling UI. Safety-net (bila webhook telat) -- bila Mayar
 * sudah LUNAS langsung diaktifkan dari sini juga (idempotent lewat klaim atomik).
 */
export async function getMayarPaymentStatus(requestId: string): Promise<MayarPaymentStatus> {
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
  if (r.status !== "pending") return { status: r.status as MayarPaymentStatus["status"], paid: false };

  // Safety-net: tanya Mayar langsung (memakai payment_ref milik server sendiri, bukan
  // input klien); bila lunas & valid -> aktifkan (idempotent via klaim atomik).
  if (r.payment_ref) {
    const detail = await getInvoiceDetail(r.payment_ref);
    if (detail.ok && detail.data.paid) {
      const expected = Number(r.amount) || 0;
      if (expected > 0 && Math.abs(detail.data.amount - expected) <= 1) {
        const res = await activateSubscriptionRequest(svc, r, { amount: expected, method: "mayar", actorUserId: null, auto: true });
        if (res.success) {
          revalidatePath("/admin/langganan");
          return { status: "approved", paid: true };
        }
      }
    }
  }
  return { status: "pending", paid: false };
}
