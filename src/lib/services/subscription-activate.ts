// Inti aktivasi paket langganan — dipakai bersama oleh:
//  - approveSubscriptionRequest (super admin, manual) di actions/platform.ts
//  - webhook payment gateway otomatis (mis. app/api/mayar/callback/route.ts)
// Modul biasa (BUKAN "use server") agar bisa diimpor route handler & server action.

import { createServiceClient } from "@/lib/supabase/server";
import { PLAN_LIMITS, planLabel } from "@/lib/plan";
import { scheduleFirstPurchaseEmail } from "@/lib/email/first-purchase";
import { notifyMany } from "@/lib/notify";
import { recordAuditEvent } from "@/lib/security/audit-log";
import { VALID_PAID_PLANS, VALID_SOLO_PLANS } from "@/lib/subscription-shared";
import { computeRenewalBase } from "@/lib/services/renewal-base";
import type { InstitutionPlan } from "@/types";

export { computeRenewalBase };

type Svc = ReturnType<typeof createServiceClient>;

const ACTIVATABLE_PLANS: InstitutionPlan[] = [...VALID_PAID_PLANS, ...VALID_SOLO_PLANS];

function addMonths(d: Date, n: number): Date {
  const x = new Date(d);
  x.setMonth(x.getMonth() + n);
  return x;
}
const dateOnly = (d: Date): string => d.toISOString().slice(0, 10);

export interface ActivatableRequest {
  id: string;
  institution_id: string;
  plan: string | null;
  duration_months: number | string | null;
  amount: number | string | null;
  method?: string | null;
  status?: string | null;
}

export interface ActivateOptions {
  /** Nominal final (override amount di baris). */
  amount?: number;
  /** Metode pembayaran (mis. 'manual', 'mayar'). */
  method?: string;
  /** User yang mengaktifkan (super admin). null untuk otomatis. */
  actorUserId?: string | null;
  /** true bila aktivasi otomatis dari gateway (webhook). */
  auto?: boolean;
}

export interface ActivateResult {
  success?: boolean;
  error?: string;
  /** true bila request sudah 'approved' sebelumnya (idempotent no-op). */
  alreadyDone?: boolean;
}

/**
 * Aktifkan paket dari sebuah subscription_request: set institutions active + plan +
 * plan_expires_at (menumpuk bila masih aktif), catat billing, tandai request approved,
 * notif pemilik tenant, audit.
 *
 * ATOMIK & IDEMPOTENT: langkah pertama adalah "klaim" baris via UPDATE bersyarat
 * `WHERE status='pending'`. Ini satu-satunya sumber kebenaran idempotency — bukan
 * `req.status` yang dibaca pemanggil sebelum getTransaction() (network call), yang bisa
 * basi saat dua pemanggil (webhook + polling, atau retry) berjalan bersamaan. Baris yang
 * BUKAN 'pending' (approved/canceled/expired/rejected) TIDAK PERNAH bisa diklaim ulang,
 * jadi ini juga mencegah "ghost activation" dari invoice yang sudah dibatalkan/kedaluwarsa.
 */
export async function activateSubscriptionRequest(
  svc: Svc,
  req: ActivatableRequest,
  opts: ActivateOptions
): Promise<ActivateResult> {
  if (req.status === "approved") return { success: true, alreadyDone: true };

  const now = new Date();
  const plan = (ACTIVATABLE_PLANS.includes(req.plan as InstitutionPlan) ? req.plan : "pro") as InstitutionPlan;
  const months = Number(req.duration_months) || 1;
  const amount =
    opts.amount != null && Number.isFinite(opts.amount) && opts.amount >= 0 ? Math.round(opts.amount) : Number(req.amount) || 0;

  const claimFields = { status: "approved" as const, reviewed_by: opts.actorUserId ?? null, reviewed_at: now.toISOString() };
  let claim = await svc
    .from("subscription_requests")
    .update(opts.auto ? { ...claimFields, paid_at: now.toISOString() } : claimFields)
    .eq("id", req.id)
    .eq("status", "pending")
    .select("id");
  if (claim.error?.code === "42703" && opts.auto) {
    // paid_at belum ada (migration_ipaymu belum dijalankan) → klaim tanpa kolom itu.
    claim = await svc.from("subscription_requests").update(claimFields).eq("id", req.id).eq("status", "pending").select("id");
  }
  if (claim.error) return { error: "Gagal mengklaim permintaan." };
  if (!claim.data || claim.data.length === 0) {
    // Kalah race (pemanggil lain menang) ATAU baris sudah bukan 'pending'. Bedakan:
    // sudah 'approved' → idempotent, aman dilaporkan sukses. Selain itu (canceled/
    // expired/rejected) → JANGAN laporkan sukses, meski pembayarannya valid.
    const { data: cur } = await svc.from("subscription_requests").select("status").eq("id", req.id).maybeSingle();
    if (cur?.status === "approved") return { success: true, alreadyDone: true };
    return { error: "Permintaan tidak lagi berstatus pending (mungkin sudah diproses/dibatalkan/kedaluwarsa)." };
  }

  // Baris berhasil diklaim (menang race) — dari sini boleh menulis efek samping.
  const { data: inst } = await svc
    .from("institutions")
    .select("nama, founding, plan_expires_at, trial_ends_at")
    .eq("id", req.institution_id)
    .single();
  const rollback = () => svc.from("subscription_requests").update({ status: "pending" }).eq("id", req.id).eq("status", "approved");
  if (!inst) {
    await rollback();
    return { error: "Institusi tidak ditemukan." };
  }
  if (inst.founding) {
    await rollback();
    return { error: "Institusi founding dikelola otomatis (tidak perlu langganan)." };
  }

  // Perpanjangan menumpuk dari basis: sekarang, sisa paket aktif, atau sisa trial —
  // yang paling besar (lihat computeRenewalBase).
  const base = computeRenewalBase(now, inst.plan_expires_at as string | null, inst.trial_ends_at as string | null);
  const newExpiry = addMonths(base, months);

  const { error: upErr } = await svc
    .from("institutions")
    .update({
      plan,
      status: "active",
      trial_ends_at: null,
      plan_expires_at: newExpiry.toISOString(),
      max_concurrent_students: PLAN_LIMITS[plan].maxConcurrentStudents,
    })
    .eq("id", req.institution_id);
  if (upErr) {
    // Gagal di tengah jalan → lepaskan klaim agar retry berikutnya (webhook/polling) bisa coba lagi.
    await rollback();
    if (upErr.code === "42703") return { error: "Kolom plan_expires_at belum ada. Jalankan migration_subscription.sql." };
    return { error: "Gagal mengaktifkan paket." };
  }

  // Catat pembayaran (defensif bila tabel/kolom billing belum ada; dedup via
  // source_request_id kalau migration_payment_hardening.sql sudah jalan).
  const { error: billErr } = await svc.from("billing_records").insert({
    institution_id: req.institution_id,
    jumlah: amount,
    plan,
    periode_mulai: dateOnly(now),
    periode_selesai: dateOnly(newExpiry),
    metode: opts.method || req.method || "manual",
    catatan: `${opts.auto ? `Pembayaran otomatis (${opts.method ?? "gateway"})` : "Aktivasi via permintaan langganan"} (${months} bln)`,
    status: "paid",
    created_by: opts.actorUserId ?? null,
    source_request_id: req.id,
  });
  if (billErr && billErr.code !== "23505" && billErr.code !== "42703") {
    console.error("activateSubscriptionRequest: gagal mencatat billing_records", billErr);
  }

  // Notif pemilik tenant: admin sekolah ATAU guru mandiri.
  const { data: owners } = await svc
    .from("profiles")
    .select("id, full_name")
    .eq("institution_id", req.institution_id)
    .in("role", ["admin", "teacher_solo"]);
  await notifyMany(
    (owners || []).map((o) => ({
      userId: o.id as string,
      institutionId: req.institution_id,
      type: "message" as const,
      title: "Paket langganan aktif 🎉",
      body: `Paket ${plan.toUpperCase()} aktif hingga ${newExpiry.toLocaleDateString("id-ID", { day: "numeric", month: "long", year: "numeric" })}.`,
      href: "/admin/langganan",
    }))
  );

  // Pembelian pertama → email sambutan dari tim pendampingan (fail-open, di belakang layar).
  await scheduleFirstPurchaseEmail(svc, {
    requestId: req.id,
    institutionId: req.institution_id,
    namaInstitusi: (inst.nama as string) || "sekolah Anda",
    planLabel: planLabel(plan),
    berlakuHingga: newExpiry,
    owners: (owners || []).map((o) => ({ id: o.id as string, full_name: (o.full_name as string | null) ?? null })),
  });

  await recordAuditEvent({
    eventType: opts.auto ? "subscription_paid_auto" : "subscription_approved",
    actorUserId: opts.actorUserId ?? undefined,
    metadata: { requestId: req.id, institutionId: req.institution_id, institutionName: inst.nama, plan, months, amount },
  });

  return { success: true };
}
