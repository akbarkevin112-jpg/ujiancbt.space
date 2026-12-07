/**
 * Akses database untuk sesi login & perangkat (migration_batas_sesi_admin.sql).
 * Semua defensif: bila migration belum dijalankan, login tetap jalan seperti
 * biasa (tanpa batas perangkat) dan daftar perangkat ditandai belum aktif.
 */
import type { SupabaseClient } from "@supabase/supabase-js";
import { toLoginDevices, type LoginDevice, type SessionRow } from "@/lib/login-devices";
import { getClientIpFromHeaders } from "@/lib/security/rate-limit";

/** Fungsi SQL belum dibuat (PostgREST PGRST202 / Postgres 42883). */
export function isMissingFunctionError(error: { code?: string; message?: string } | null | undefined): boolean {
  if (!error) return false;
  return (
    error.code === "PGRST202" ||
    error.code === "42883" ||
    /could not find the function|function .* does not exist/i.test(error.message ?? "")
  );
}

/**
 * Catat perangkat sesi yang BARU masuk & (khusus admin sekolah) keluarkan
 * perangkat lama di atas batas. Wajib dipanggil dengan klien yang sudah
 * memegang sesi baru itu. Tidak pernah menggagalkan login.
 * Mengembalikan jumlah perangkat lama yang dikeluarkan.
 */
export async function registerLoginSession(supabase: SupabaseClient, requestHeaders: Headers): Promise<number> {
  try {
    const userAgent = requestHeaders.get("user-agent")?.slice(0, 500) ?? null;
    const ip = getClientIpFromHeaders(requestHeaders);
    const { data, error } = await supabase.rpc("register_login_session", {
      p_user_agent: userAgent,
      p_ip: ip === "unknown" ? null : ip.slice(0, 64),
    });
    if (error) {
      if (!isMissingFunctionError(error)) console.error("register_login_session gagal:", error.message);
      return 0;
    }
    const removed = Number(data);
    if (removed < 0) console.error("register_login_session: gagal memangkas sesi lama (lihat log Postgres).");
    return Number.isFinite(removed) && removed > 0 ? removed : 0;
  } catch (error) {
    console.error("register_login_session dilewati:", error);
    return 0;
  }
}

export interface MyDevices {
  /** false = migration belum dijalankan / gagal memuat. */
  available: boolean;
  devices: LoginDevice[];
}

export async function listMyDevices(supabase: SupabaseClient, nowMs: number = Date.now()): Promise<MyDevices> {
  try {
    const { data, error } = await supabase.rpc("list_my_sessions");
    if (error) {
      if (!isMissingFunctionError(error)) console.error("list_my_sessions gagal:", error.message);
      return { available: false, devices: [] };
    }
    return { available: true, devices: toLoginDevices((data ?? []) as SessionRow[], nowMs) };
  } catch (error) {
    console.error("list_my_sessions dilewati:", error);
    return { available: false, devices: [] };
  }
}
