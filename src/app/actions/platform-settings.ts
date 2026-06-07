"use server";

import { revalidatePath } from "next/cache";
import { createServiceClient } from "@/lib/supabase/server";
import { getActiveUser } from "@/lib/auth";
import { isSuperAdmin } from "@/lib/super-admin";
import { recordAuditEvent } from "@/lib/security/audit-log";

export interface PlatformSettings {
  selfRegistrationEnabled: boolean;
  defaultTrialDays: number;
  maintenance: { on: boolean; message: string };
}

const DEFAULTS: PlatformSettings = {
  selfRegistrationEnabled: true,
  defaultTrialDays: 3,
  maintenance: { on: false, message: "" },
};

/** Baca pengaturan platform (service-role; aman dipanggil dari mana saja server). */
export async function getPlatformSettings(): Promise<PlatformSettings> {
  try {
    const svc = createServiceClient();
    const { data, error } = await svc.from("platform_settings").select("key, value");
    if (error) return DEFAULTS;
    const map = new Map((data || []).map((r) => [r.key as string, r.value]));
    const reg = map.get("self_registration_enabled");
    const trial = map.get("default_trial_days");
    const maint = map.get("maintenance") as { on?: unknown; message?: unknown } | undefined;
    return {
      selfRegistrationEnabled: typeof reg === "boolean" ? reg : DEFAULTS.selfRegistrationEnabled,
      defaultTrialDays: Number(trial) > 0 ? Math.trunc(Number(trial)) : DEFAULTS.defaultTrialDays,
      maintenance:
        maint && typeof maint === "object"
          ? { on: !!maint.on, message: String(maint.message ?? "") }
          : DEFAULTS.maintenance,
    };
  } catch {
    return DEFAULTS;
  }
}

export async function updatePlatformSettings(
  s: PlatformSettings
): Promise<{ success?: boolean; error?: string }> {
  const session = await getActiveUser();
  if (!isSuperAdmin(session)) return { error: "Akses ditolak (khusus super admin)." };
  const trial = Math.trunc(s.defaultTrialDays);
  if (!Number.isFinite(trial) || trial < 0 || trial > 365) return { error: "Lama trial 0–365 hari." };

  const now = new Date().toISOString();
  const rows = [
    { key: "self_registration_enabled", value: !!s.selfRegistrationEnabled, updated_at: now },
    { key: "default_trial_days", value: trial, updated_at: now },
    { key: "maintenance", value: { on: !!s.maintenance.on, message: (s.maintenance.message ?? "").slice(0, 300) }, updated_at: now },
  ];
  const svc = createServiceClient();
  const { error } = await svc.from("platform_settings").upsert(rows, { onConflict: "key" });
  if (error) {
    if (error.code === "42P01") return { error: "Tabel pengaturan belum ada. Jalankan migration_platform_settings.sql." };
    return { error: "Gagal menyimpan pengaturan." };
  }
  await recordAuditEvent({ eventType: "platform_settings_updated", actorUserId: session?.user.id, metadata: { selfRegistration: s.selfRegistrationEnabled, defaultTrialDays: trial, maintenance: s.maintenance.on } });
  revalidatePath("/super-admin");
  return { success: true };
}
