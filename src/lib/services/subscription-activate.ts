// Inti aktivasi paket langganan — dipakai bersama oleh:
//  - approveSubscriptionRequest (super admin, manual) di actions/platform.ts
//  - webhook iPaymu (otomatis) di app/api/ipaymu/callback/route.ts
// Modul biasa (BUKAN "use server") agar bisa diimpor route handler & server action.

import { createServiceClient } from "@/lib/supabase/server";
import { PLAN_LIMITS } from "@/lib/plan";
import { notifyMany } from "@/lib/notify";
import { recordAuditEvent } from "@/lib/security/audit-log";
import { VALID_PAID_PLANS, VALID_SOLO_PLANS } from "@/lib/subscription-shared";
import type { InstitutionPlan } from "@/types";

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
  /** Metode pembayaran (mis. 'manual', 'ipaymu:qris'). */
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
 * notif pemilik tenant, audit. IDEMPOTENT: bila sudah approved → no-op.
 */
export async function activateSubscriptionRequest(
  svc: Svc,
  req: ActivatableRequest,
  opts: ActivateOptions
): Promise<ActivateResult> {
  if (req.status === "approved") return { success: true, alreadyDone: true };

  const plan = (ACTIVATABLE_PLANS.includes(req.plan as InstitutionPlan) ? req.plan : "pro") as InstitutionPlan;
  const months = Number(req.duration_months) || 1;
  const amount =
    opts.amount != null && Number.isFinite(opts.amount) && opts.amount >= 0 ? Math.round(opts.amount) : Number(req.amount) || 0;

  const { data: inst } = await svc.from("institutions").select("nama, founding, plan_expires_at").eq("id", req.institution_id).single();
  if (!inst) return { error: "Institusi tidak ditemukan." };
  if (inst.founding) return { error: "Institusi founding dikelola otomatis (tidak perlu langganan)." };

  // Perpanjangan menumpuk bila masih aktif.
  const now = new Date();
  const curExp = inst.plan_expires_at ? new Date(inst.plan_expires_at as string) : null;
  const base = curExp && curExp.getTime() > now.getTime() ? curExp : now;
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
    if (upErr.code === "42703") return { error: "Kolom plan_expires_at belum ada. Jalankan migration_subscription.sql." };
    return { error: "Gagal mengaktifkan paket." };
  }

  // Catat pembayaran (defensif bila tabel billing belum ada).
  await svc.from("billing_records").insert({
    institution_id: req.institution_id,
    jumlah: amount,
    plan,
    periode_mulai: dateOnly(now),
    periode_selesai: dateOnly(newExpiry),
    metode: opts.method || req.method || "manual",
    catatan: `${opts.auto ? "Pembayaran otomatis (iPaymu)" : "Aktivasi via permintaan langganan"} (${months} bln)`,
    status: "paid",
    created_by: opts.actorUserId ?? null,
  });

  // Tandai request approved (+ paid_at bila otomatis; kolom baru → defensif via 2 langkah).
  await svc
    .from("subscription_requests")
    .update({ status: "approved", reviewed_by: opts.actorUserId ?? null, reviewed_at: now.toISOString() })
    .eq("id", req.id);
  if (opts.auto) {
    // paid_at kolom dari migration_ipaymu (fitur otomatis pasti sudah dimigrasi bila sampai sini).
    await svc.from("subscription_requests").update({ paid_at: now.toISOString() }).eq("id", req.id);
  }

  // Notif pemilik tenant: admin sekolah ATAU guru mandiri.
  const { data: owners } = await svc
    .from("profiles")
    .select("id")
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

  await recordAuditEvent({
    eventType: opts.auto ? "subscription_paid_ipaymu" : "subscription_approved",
    actorUserId: opts.actorUserId ?? undefined,
    metadata: { requestId: req.id, institutionId: req.institution_id, institutionName: inst.nama, plan, months, amount },
  });

  return { success: true };
}
