import crypto from "node:crypto";
import { createServiceClient } from "@/lib/supabase/server";

type ConsumeRateLimitOptions = {
  scope: string;
  identifier: string;
  maxAttempts: number;
  windowSeconds: number;
  blockSeconds: number;
};

type RateLimitRow = {
  id: string;
  attempt_count: number;
  window_start: string;
  blocked_until: string | null;
};

export type RateLimitResult = {
  allowed: boolean;
  retryAfterSeconds?: number;
};

function hashIdentifier(identifier: string) {
  return crypto.createHash("sha256").update(identifier).digest("hex");
}

function secondsUntil(dateIso: string, nowMs = Date.now()) {
  return Math.max(1, Math.ceil((new Date(dateIso).getTime() - nowMs) / 1000));
}

function isMissingRateLimitTable(error: { code?: string; message?: string } | null) {
  if (!error) return false;
  return error.code === "42P01" || (error.message ?? "").includes("security_rate_limits");
}

export async function consumeRateLimit(
  options: ConsumeRateLimitOptions
): Promise<RateLimitResult> {
  try {
    const supabase = createServiceClient();
    const rateKey = hashIdentifier(options.identifier);
    const now = new Date();
    const nowIso = now.toISOString();

    const { data: existing, error: selectError } = await supabase
      .from("security_rate_limits")
      .select("id, attempt_count, window_start, blocked_until")
      .eq("scope", options.scope)
      .eq("rate_key", rateKey)
      .maybeSingle<RateLimitRow>();

    if (selectError) {
      if (isMissingRateLimitTable(selectError)) {
        console.error(
          "[SECURITY] RATE LIMITING NONAKTIF: tabel security_rate_limits belum ada. " +
            "Jalankan phase7_security_hardening.sql di Supabase untuk mengaktifkan proteksi brute-force."
        );
        return { allowed: true };
      }

      console.error("Gagal membaca rate limit:", selectError);
      return { allowed: true };
    }

    if (
      existing &&
      (
        typeof existing.id !== "string" ||
        typeof existing.attempt_count !== "number" ||
        typeof existing.window_start !== "string"
      )
    ) {
      console.warn("Rate limit row tidak valid. Rate limit dilewati untuk request ini.");
      return { allowed: true };
    }

    if (existing?.blocked_until && new Date(existing.blocked_until).getTime() > now.getTime()) {
      return {
        allowed: false,
        retryAfterSeconds: secondsUntil(existing.blocked_until, now.getTime()),
      };
    }

    if (!existing) {
      const { error: insertError } = await supabase
        .from("security_rate_limits")
        .insert({
          scope: options.scope,
          rate_key: rateKey,
          attempt_count: 1,
          window_start: nowIso,
          last_attempt_at: nowIso,
        });

      if (insertError && !isMissingRateLimitTable(insertError)) {
        console.error("Gagal membuat rate limit:", insertError);
      }

      return { allowed: true };
    }

    const windowStartMs = new Date(existing.window_start).getTime();
    const windowExpired = now.getTime() - windowStartMs > options.windowSeconds * 1000;
    const nextCount = windowExpired ? 1 : existing.attempt_count + 1;
    const shouldBlock = nextCount > options.maxAttempts;
    const blockedUntil = shouldBlock
      ? new Date(now.getTime() + options.blockSeconds * 1000).toISOString()
      : null;

    const { error: updateError } = await supabase
      .from("security_rate_limits")
      .update({
        attempt_count: nextCount,
        window_start: windowExpired ? nowIso : existing.window_start,
        last_attempt_at: nowIso,
        blocked_until: blockedUntil,
      })
      .eq("id", existing.id);

    if (updateError && !isMissingRateLimitTable(updateError)) {
      console.error("Gagal memperbarui rate limit:", updateError);
      return { allowed: true };
    }

    if (shouldBlock) {
      return {
        allowed: false,
        retryAfterSeconds: options.blockSeconds,
      };
    }

    return { allowed: true };
  } catch (error) {
    console.error("Rate limit fail-open:", error);
    return { allowed: true };
  }
}

/**
 * Cek status blokir TANPA menambah hitungan (read-only). Dipakai untuk operasi
 * yang sah-nya boleh diulang banyak kali dari satu IP — mis. banyak siswa satu
 * sekolah di belakang SATU IP publik (NAT/SEB). Hitungan hanya naik dari
 * percobaan GAGAL (panggil consumeRateLimit di jalur gagal saja).
 */
export async function checkRateLimit(scope: string, identifier: string): Promise<RateLimitResult> {
  try {
    const supabase = createServiceClient();
    const rateKey = hashIdentifier(identifier);
    const { data: existing, error } = await supabase
      .from("security_rate_limits")
      .select("blocked_until")
      .eq("scope", scope)
      .eq("rate_key", rateKey)
      .maybeSingle<{ blocked_until: string | null }>();

    if (error) return { allowed: true }; // tabel belum ada / error → fail-open
    if (existing?.blocked_until && new Date(existing.blocked_until).getTime() > Date.now()) {
      return { allowed: false, retryAfterSeconds: secondsUntil(existing.blocked_until) };
    }
    return { allowed: true };
  } catch (error) {
    console.error("checkRateLimit fail-open:", error);
    return { allowed: true };
  }
}

/**
 * Reset hitungan untuk identifier (hapus baris). Dipanggil saat percobaan SAH
 * (mis. token ujian benar) agar IP sekolah yang ramai tidak menumpuk blokir.
 */
export async function clearRateLimit(scope: string, identifier: string): Promise<void> {
  try {
    const supabase = createServiceClient();
    const rateKey = hashIdentifier(identifier);
    await supabase.from("security_rate_limits").delete().eq("scope", scope).eq("rate_key", rateKey);
  } catch (error) {
    console.error("clearRateLimit dilewati:", error);
  }
}

export function getClientIpFromHeaders(headers: Headers) {
  const forwardedFor = headers.get("x-forwarded-for");
  if (forwardedFor) {
    return forwardedFor.split(",")[0]?.trim() || "unknown";
  }

  return (
    headers.get("x-real-ip") ||
    headers.get("cf-connecting-ip") ||
    headers.get("x-client-ip") ||
    "unknown"
  );
}
