"use server";

import { revalidatePath } from "next/cache";
import { createServiceClient } from "@/lib/supabase/server";
import { getEffectivePlan, type EffectivePlan } from "@/lib/plan";
import { getPricingConfig } from "@/app/actions/pricing";
import { getPaymentConfig } from "@/app/actions/payment-config";
import { computePlanPrice, isValidDurationMonths, type PricingConfig } from "@/lib/marketing";
import { type PaymentConfig } from "@/lib/payment-config";
import { notifyMany } from "@/lib/notify";
import { recordAuditEvent } from "@/lib/security/audit-log";
import { isMayarEnabled } from "@/lib/mayar";
import { activeSessionsQuery } from "@/lib/exam-capacity";
import { requireTenantManager, validPlansFor } from "@/lib/subscription-shared";
import type { Institution, InstitutionPlan, SubscriptionRequest } from "@/types";

interface RequestRow {
  id: string;
  institution_id: string;
  plan: string;
  duration_months: number | string | null;
  amount: number | string | null;
  method: string | null;
  proof_url: string | null;
  note: string | null;
  status: string | null;
  requested_by: string | null;
  reviewed_by: string | null;
  reviewed_at: string | null;
  review_note: string | null;
  created_at: string;
  payment_provider?: string | null;
  payment_method?: string | null;
  payment_channel?: string | null;
  payment_no?: string | null;
  payment_qr?: string | null;
  payment_expired_at?: string | null;
}

function mapRequest(r: RequestRow): SubscriptionRequest {
  const status = (["pending", "approved", "rejected", "canceled", "expired"] as const).find((s) => s === r.status) ?? "pending";
  return {
    id: r.id,
    institution_id: r.institution_id,
    plan: (r.plan as InstitutionPlan) ?? "pro",
    duration_months: Number(r.duration_months) || 1,
    amount: Number(r.amount) || 0,
    method: r.method ?? null,
    proof_url: r.proof_url ?? null,
    note: r.note ?? null,
    status,
    requested_by: r.requested_by ?? null,
    reviewed_by: r.reviewed_by ?? null,
    reviewed_at: r.reviewed_at ?? null,
    review_note: r.review_note ?? null,
    created_at: r.created_at,
    payment_provider: r.payment_provider ?? null,
    payment_method: r.payment_method ?? null,
    payment_channel: r.payment_channel ?? null,
    payment_no: r.payment_no ?? null,
    payment_qr: r.payment_qr ?? null,
    payment_expired_at: r.payment_expired_at ?? null,
  };
}

export interface SubscriptionContext {
  institutionId: string;
  institutionName: string;
  plan: EffectivePlan | null;
  pricing: PricingConfig;
  payment: PaymentConfig;
  /** Permintaan yang masih menunggu (maks 1), bila ada. */
  pending: SubscriptionRequest | null;
  /** Riwayat permintaan terbaru (untuk info). */
  recent: SubscriptionRequest[];
  /** false bila tabel subscription_requests belum dimigrasi. */
  supported: boolean;
  /** Jenis tenant: 'school' (sekolah) atau 'individual' (guru mandiri). */
  institutionType: "school" | "individual";
  /** true bila pembayaran otomatis (Mayar) aktif (kredensial env tersedia). */
  mayarEnabled: boolean;
  /** Pemakaian saat ini; null per item bila gagal dihitung. */
  usage: PlanUsage;
}

export interface PlanUsage {
  /** Peserta yang sedang login/mengerjakan ujian yang belum berakhir. */
  activeStudents: number | null;
  /** Akun guru aktif (null untuk guru mandiri). */
  teachers: number | null;
  /** Jumlah soal di semua bank soal sekolah. */
  bankQuestions: number | null;
}

/**
 * Hitungan pemakaian untuk halaman Langganan. Hanya menghitung (head: true),
 * tidak mengambil baris, dan hanya jalan saat halaman ini dibuka.
 */
async function loadUsage(
  svc: ReturnType<typeof createServiceClient>,
  institutionId: string,
  individual: boolean
): Promise<PlanUsage> {
  const [active, teachers, banks] = await Promise.all([
    activeSessionsQuery(svc, institutionId),
    individual
      ? Promise.resolve(null)
      : svc
          .from("profiles")
          .select("id", { count: "exact", head: true })
          .eq("institution_id", institutionId)
          .eq("role", "teacher")
          .eq("status", "active"),
    svc.from("exams").select("id").eq("institution_id", institutionId).eq("tipe_ujian", "bank"),
  ]);

  let bankQuestions: number | null = null;
  if (!banks.error) {
    const bankIds = ((banks.data as { id: string }[] | null) ?? []).map((b) => b.id);
    if (bankIds.length === 0) {
      bankQuestions = 0;
    } else {
      const q = await svc.from("questions").select("id", { count: "exact", head: true }).in("exam_id", bankIds);
      bankQuestions = q.error ? null : (q.count ?? 0);
    }
  }

  return {
    activeStudents: active.error ? null : (active.count ?? 0),
    teachers: !teachers || teachers.error ? null : (teachers.count ?? 0),
    bankQuestions,
  };
}

/** Konteks halaman langganan sekolah (paket aktif + harga + cara bayar + status permintaan). */
export async function getSubscriptionContext(): Promise<{ data?: SubscriptionContext; error?: string }> {
  const guard = await requireTenantManager();
  if (!guard.ok) return { error: guard.error };

  const svc = createServiceClient();
  const [{ data: instRow }, pricing, payment] = await Promise.all([
    svc.from("institutions").select("*").eq("id", guard.institutionId).maybeSingle(),
    getPricingConfig(),
    getPaymentConfig(),
  ]);
  if (!instRow) return { error: "Sekolah tidak ditemukan." };
  const institution = instRow as Institution;

  let pending: SubscriptionRequest | null = null;
  let recent: SubscriptionRequest[] = [];
  let supported = true;
  const [{ data: reqs, error: reqErr }, usage] = await Promise.all([
    svc
      .from("subscription_requests")
      .select("*")
      .eq("institution_id", guard.institutionId)
      .order("created_at", { ascending: false })
      .limit(5),
    loadUsage(svc, guard.institutionId, guard.institutionType === "individual"),
  ]);
  if (reqErr) {
    if (reqErr.code === "42P01") supported = false; // migrasi belum jalan
  } else {
    recent = (reqs as RequestRow[]).map(mapRequest);
    pending = recent.find((r) => r.status === "pending") ?? null;
  }

  return {
    data: {
      institutionId: institution.id,
      institutionName: institution.nama,
      plan: getEffectivePlan(institution),
      pricing,
      payment,
      pending,
      recent,
      supported,
      institutionType: guard.institutionType,
      mayarEnabled: isMayarEnabled(),
      usage,
    },
  };
}

export interface CreateRequestInput {
  plan: InstitutionPlan;
  durationMonths: number;
  method?: string | null;
  note?: string | null;
  proofUrl?: string | null;
}

/** Sekolah mengajukan langganan (paket berbayar). Tercatat → super admin meninjau. */
export async function createSubscriptionRequest(
  input: CreateRequestInput
): Promise<{ request?: SubscriptionRequest; error?: string }> {
  const guard = await requireTenantManager();
  if (!guard.ok) return { error: guard.error };

  if (!validPlansFor(guard.institutionType).includes(input.plan)) return { error: "Paket tidak valid untuk diajukan." };

  const pricing = await getPricingConfig();
  const months = Math.trunc(Number(input.durationMonths) || 0);
  if (!isValidDurationMonths(months, pricing.durations)) return { error: "Durasi tidak valid." };

  const tier = pricing.plans.find((p) => p.id === input.plan);
  const { total } = computePlanPrice(tier?.monthly ?? null, months, pricing.durations);
  const amount = total ?? 0; // paket custom (Institusi) → 0, harga final ditetapkan super admin

  const svc = createServiceClient();

  // Cegah duplikat pending (selain dijaga unique index parsial).
  const { data: existing, error: exErr } = await svc
    .from("subscription_requests")
    .select("id")
    .eq("institution_id", guard.institutionId)
    .eq("status", "pending")
    .limit(1);
  if (exErr?.code === "42P01") return { error: "Fitur langganan belum aktif. Jalankan migration_subscription.sql." };
  if (existing && existing.length > 0) return { error: "Masih ada permintaan yang menunggu diproses." };

  const { data: inserted, error } = await svc
    .from("subscription_requests")
    .insert({
      institution_id: guard.institutionId,
      plan: input.plan,
      duration_months: months,
      amount,
      method: input.method || null,
      note: (input.note || "").slice(0, 500) || null,
      proof_url: input.proofUrl || null,
      status: "pending",
      requested_by: guard.userId,
    })
    .select("*")
    .single();
  if (error) {
    if (error.code === "42P01") return { error: "Fitur langganan belum aktif. Jalankan migration_subscription.sql." };
    if (error.code === "23505") return { error: "Masih ada permintaan yang menunggu diproses." };
    return { error: "Gagal mengirim permintaan langganan." };
  }

  // Notifikasi semua super admin (fail-open).
  const [{ data: inst }, { data: sus }] = await Promise.all([
    svc.from("institutions").select("nama").eq("id", guard.institutionId).maybeSingle(),
    svc.from("profiles").select("id").eq("role", "super_admin"),
  ]);
  const schoolName = inst?.nama ?? "Sekolah";
  await notifyMany(
    (sus ?? []).map((s) => ({
      userId: s.id as string,
      type: "message" as const,
      title: "Permintaan langganan baru",
      body: `${schoolName} — ${input.plan.toUpperCase()} ${months} bln (oleh ${guard.name}). Tinjau di konsol.`,
      href: "/super-admin?tab=keuangan",
      dedupeKey: `subreq:${inserted.id}`,
    }))
  );

  await recordAuditEvent({
    eventType: "subscription_requested",
    actorUserId: guard.userId,
    metadata: { institutionId: guard.institutionId, institutionName: guard.name, plan: input.plan, months, amount },
  });
  revalidatePath("/admin/langganan");
  return { request: mapRequest(inserted as RequestRow) };
}

/** Sekolah membatalkan permintaan yang masih menunggu. */
export async function cancelSubscriptionRequest(id: string): Promise<{ success?: boolean; error?: string }> {
  const guard = await requireTenantManager();
  if (!guard.ok) return { error: guard.error };
  if (!id) return { error: "Permintaan tidak valid." };

  const svc = createServiceClient();
  const { error } = await svc
    .from("subscription_requests")
    .update({ status: "canceled" })
    .eq("id", id)
    .eq("institution_id", guard.institutionId)
    .eq("status", "pending");
  if (error) {
    if (error.code === "42P01") return { success: true };
    return { error: "Gagal membatalkan permintaan." };
  }
  revalidatePath("/admin/langganan");
  return { success: true };
}
