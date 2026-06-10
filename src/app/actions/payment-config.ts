"use server";

import { revalidatePath } from "next/cache";
import { createServiceClient } from "@/lib/supabase/server";
import { getActiveUser } from "@/lib/auth";
import { isSuperAdmin } from "@/lib/super-admin";
import { recordAuditEvent } from "@/lib/security/audit-log";
import { DEFAULT_PAYMENT_CONFIG, sanitizePaymentConfig, type PaymentConfig } from "@/lib/payment-config";

/**
 * Baca konfig pembayaran (service-role). Aman dipanggil dari halaman sekolah.
 * Fallback ke default bila key/tabel belum ada.
 */
export async function getPaymentConfig(): Promise<PaymentConfig> {
  try {
    const svc = createServiceClient();
    const { data, error } = await svc.from("platform_settings").select("value").eq("key", "payment").maybeSingle();
    if (error || !data) return DEFAULT_PAYMENT_CONFIG;
    return sanitizePaymentConfig(data.value);
  } catch {
    return DEFAULT_PAYMENT_CONFIG;
  }
}

export async function updatePaymentConfig(config: PaymentConfig): Promise<{ success?: boolean; error?: string }> {
  const session = await getActiveUser();
  if (!isSuperAdmin(session)) return { error: "Akses ditolak (khusus super admin)." };

  const clean = sanitizePaymentConfig(config);
  const svc = createServiceClient();
  const { error } = await svc
    .from("platform_settings")
    .upsert({ key: "payment", value: clean, updated_at: new Date().toISOString() }, { onConflict: "key" });
  if (error) {
    if (error.code === "42P01") return { error: "Tabel pengaturan belum ada. Jalankan migration_platform_settings.sql." };
    return { error: "Gagal menyimpan konfigurasi pembayaran." };
  }

  await recordAuditEvent({
    eventType: "payment_config_updated",
    actorUserId: session?.user.id,
    metadata: { banks: clean.banks.length, ewallets: clean.ewallets.length, hasQris: !!clean.qrisImageUrl },
  });
  revalidatePath("/super-admin");
  return { success: true };
}
