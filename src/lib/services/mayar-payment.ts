// Inti pembuatan invoice pembayaran Mayar.id -- dipakai bersama oleh server action
// (createMayarPayment, sesi web) dan getMayarPaymentStatus/webhook untuk re-query.
// Modul biasa (BUKAN "use server") agar bisa diimpor route handler & server action.
//
// CATATAN KEAMANAN: modul ini HANYA membuat invoice 'pending'. Aktivasi paket
// (institutions.status jadi 'active') tetap eksklusif lewat activateSubscriptionRequest
// (klaim atomik, sudah dikeraskan untuk iPaymu) yang dipicu setelah webhook/polling
// re-query status resmi ke Mayar -- tidak ada jalur baru untuk aktivasi tanpa
// pembayaran tervalidasi.

import { createServiceClient } from "@/lib/supabase/server";
import { validPlansFor } from "@/lib/subscription-shared";
import { getPricingConfig } from "@/app/actions/pricing";
import { buildSubscriptionInvoiceItems, isValidDurationMonths } from "@/lib/marketing";
import { consumeRateLimit } from "@/lib/security/rate-limit";
import { createInvoice } from "@/lib/mayar";
import type { InstitutionPlan } from "@/types";

type Svc = ReturnType<typeof createServiceClient>;

export interface MayarPaymentInvoice {
  requestId: string;
  link: string;
  amount: number;
  expiredAt: string | null;
}

export interface CreateMayarInvoiceInput {
  institutionId: string;
  institutionType: "school" | "individual";
  plan: InstitutionPlan;
  durationMonths: number;
  buyerName: string;
  buyerEmail: string;
  buyerPhone: string;
  requestedBy: string | null;
  origin: string;
  rateLimitScope: string;
  rateLimitIdentifier: string;
}

/** Buat invoice pembayaran Mayar (link checkout ter-host di domain Mayar). */
export async function createMayarInvoice(
  svc: Svc,
  input: CreateMayarInvoiceInput
): Promise<{ invoice?: MayarPaymentInvoice; error?: string }> {
  const lim = await consumeRateLimit({
    scope: input.rateLimitScope,
    identifier: input.rateLimitIdentifier,
    maxAttempts: 20,
    windowSeconds: 3600,
    blockSeconds: 1800,
  });
  if (!lim.allowed) return { error: `Terlalu banyak percobaan. Coba lagi ~${lim.retryAfterSeconds ?? 1800} detik.` };

  if (!validPlansFor(input.institutionType).includes(input.plan)) return { error: "Paket tidak valid untuk diajukan." };

  const pricing = await getPricingConfig();
  const months = Math.trunc(Number(input.durationMonths) || 0);
  if (!isValidDurationMonths(months, pricing.durations)) return { error: "Durasi tidak valid." };

  const tier = pricing.plans.find((p) => p.id === input.plan);
  // Rincian per bulan × jumlah bulan; total = harga paket persis (fee diserap).
  const billing = buildSubscriptionInvoiceItems(tier?.name ?? input.plan, tier?.monthly ?? null, months, pricing.durations);
  if (!billing || billing.total <= 0) return { error: "Paket ini tidak bisa dibayar otomatis. Silakan hubungi kami." };
  const amount = billing.total;

  // Bersihkan invoice Mayar 'pending' lama (mis. link kedaluwarsa) agar tak menabrak
  // unique-one-pending. Abaikan error (kolom belum ada -> tak ada invoice gateway).
  try {
    await svc
      .from("subscription_requests")
      .update({ status: "canceled" })
      .eq("institution_id", input.institutionId)
      .eq("status", "pending")
      .eq("payment_provider", "mayar");
  } catch {
    /* ignore */
  }

  const { data: row, error: insErr } = await svc
    .from("subscription_requests")
    .insert({
      institution_id: input.institutionId,
      plan: input.plan,
      duration_months: months,
      amount,
      method: "mayar:redirect",
      status: "pending",
      requested_by: input.requestedBy,
      payment_provider: "mayar",
      payment_method: "redirect",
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

  const inv = await createInvoice({
    name: input.buyerName,
    email: input.buyerEmail || "noreply@ujiancbt.space",
    mobile: buyerPhone,
    description: `Langganan ${input.plan.toUpperCase()} ${months} bulan - Portal Ujian CBT`,
    items: billing.items,
    redirectUrl: `${input.origin}/admin/langganan`,
    expiredHours: 24,
    refId: row.id,
  });
  if (!inv.ok) {
    // rollback baris agar tak menyangkut sebagai pending.
    await svc.from("subscription_requests").update({ status: "canceled" }).eq("id", row.id);
    return { error: inv.error };
  }

  // payment_ref = invoice id Mayar (dipakai untuk re-query GET /invoice/{id}).
  // payment_qr dipakai kembali untuk menyimpan link checkout (bukan string QR) --
  // pembeda perlakuan render ada di UI lewat payment_provider/payment_method.
  await svc
    .from("subscription_requests")
    .update({
      payment_ref: inv.data.id,
      payment_qr: inv.data.link,
      payment_expired_at: inv.data.expiredAt,
    })
    .eq("id", row.id);

  return {
    invoice: {
      requestId: row.id,
      link: inv.data.link,
      amount,
      expiredAt: inv.data.expiredAt,
    },
  };
}
