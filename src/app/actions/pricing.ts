"use server";

import { revalidatePath } from "next/cache";
import { createServiceClient } from "@/lib/supabase/server";
import { getActiveUser } from "@/lib/auth";
import { isSuperAdmin } from "@/lib/super-admin";
import { recordAuditEvent } from "@/lib/security/audit-log";
import { DEFAULT_PRICING, ensureGuruPlan, type PricingConfig, type PlanTier, type DurationOption } from "@/lib/marketing";

const str = (v: unknown, fallback = ""): string => (typeof v === "string" ? v : fallback);
const bool = (v: unknown): boolean => v === true;

function sanitizePlan(raw: unknown, fallback?: PlanTier): PlanTier | null {
  if (!raw || typeof raw !== "object") return fallback ?? null;
  const r = raw as Record<string, unknown>;
  const id = str(r.id, fallback?.id ?? "");
  if (!id) return fallback ?? null;
  let monthly: number | null;
  if (r.monthly === null) monthly = null;
  else if (typeof r.monthly === "number" && Number.isFinite(r.monthly) && r.monthly >= 0) monthly = Math.round(r.monthly);
  else monthly = fallback?.monthly ?? null;
  const features = Array.isArray(r.features)
    ? r.features.map((f) => str(f)).filter((f) => f.trim().length > 0).slice(0, 30)
    : fallback?.features ?? [];
  return {
    id,
    name: str(r.name, fallback?.name ?? id).slice(0, 60),
    tagline: str(r.tagline, fallback?.tagline ?? "").slice(0, 200),
    monthly,
    highlight: r.highlight === undefined ? fallback?.highlight : bool(r.highlight),
    badge: r.badge === null || r.badge === "" ? undefined : str(r.badge, fallback?.badge ?? "").slice(0, 40) || undefined,
    cta: str(r.cta, fallback?.cta ?? "Pilih").slice(0, 40),
    features,
  };
}

function sanitizeDuration(raw: unknown, fallback?: DurationOption): DurationOption | null {
  if (!raw || typeof raw !== "object") return fallback ?? null;
  const r = raw as Record<string, unknown>;
  const months = typeof r.months === "number" && Number.isFinite(r.months) && r.months > 0 ? Math.trunc(r.months) : fallback?.months;
  if (!months) return fallback ?? null;
  let discount = typeof r.discount === "number" && Number.isFinite(r.discount) ? r.discount : fallback?.discount ?? 0;
  discount = Math.min(0.9, Math.max(0, discount)); // jaga 0–90%
  return {
    months,
    label: str(r.label, fallback?.label ?? `${months} Bulan`).slice(0, 40),
    discount,
    note: r.note === null || r.note === "" ? undefined : str(r.note, fallback?.note ?? "").slice(0, 40) || undefined,
  };
}

function sanitizePricing(raw: unknown): PricingConfig {
  if (!raw || typeof raw !== "object") return DEFAULT_PRICING;
  const r = raw as Record<string, unknown>;
  const plans = Array.isArray(r.plans)
    ? r.plans.map((p) => sanitizePlan(p)).filter((p): p is PlanTier => p !== null)
    : [];
  const durations = Array.isArray(r.durations)
    ? r.durations.map((d) => sanitizeDuration(d)).filter((d): d is DurationOption => d !== null)
    : [];
  // Bila hasil kosong/cacat, jatuh ke default kode agar landing tak pernah kosong.
  return {
    plans: plans.length > 0 ? plans : DEFAULT_PRICING.plans,
    durations: durations.length > 0 ? durations : DEFAULT_PRICING.durations,
  };
}

/**
 * Baca konfigurasi harga (service-role, cookieless → aman untuk landing publik).
 * Fallback ke kode bila key belum ada / tabel belum ada / data cacat.
 */
export async function getPricingConfig(): Promise<PricingConfig> {
  try {
    const svc = createServiceClient();
    const { data, error } = await svc.from("platform_settings").select("value").eq("key", "pricing").maybeSingle();
    if (error || !data) return DEFAULT_PRICING;
    return ensureGuruPlan(sanitizePricing(data.value));
  } catch {
    return DEFAULT_PRICING;
  }
}

export async function updatePricingConfig(config: PricingConfig): Promise<{ success?: boolean; error?: string }> {
  const session = await getActiveUser();
  if (!isSuperAdmin(session)) return { error: "Akses ditolak (khusus super admin)." };

  const clean = sanitizePricing(config);

  const svc = createServiceClient();
  const { error } = await svc
    .from("platform_settings")
    .upsert({ key: "pricing", value: clean, updated_at: new Date().toISOString() }, { onConflict: "key" });
  if (error) {
    if (error.code === "42P01") return { error: "Tabel pengaturan belum ada. Jalankan migration_platform_settings.sql." };
    return { error: "Gagal menyimpan konfigurasi harga." };
  }

  await recordAuditEvent({
    eventType: "pricing_updated",
    actorUserId: session?.user.id,
    metadata: { plans: clean.plans.length, durations: clean.durations.length },
  });
  // Segarkan landing (ISR) + konsol.
  revalidatePath("/");
  revalidatePath("/super-admin");
  return { success: true };
}
