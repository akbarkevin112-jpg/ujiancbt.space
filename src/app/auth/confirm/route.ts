import { type NextRequest, NextResponse } from "next/server";
import type { EmailOtpType } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/server";
import { registerLoginSession } from "@/lib/services/login-devices";

/**
 * Endpoint konfirmasi email (pola Supabase SSR — TAHAN prefetch, lintas-perangkat).
 * WAJIB: template "Confirm signup" di Supabase diarahkan ke URL ini (pakai token_hash),
 * BUKAN {{ .ConfirmationURL }} default:
 *   {{ .SiteURL }}/auth/confirm?token_hash={{ .TokenHash }}&type=email&next=/auth/verified
 * Route ini memverifikasi token lalu:
 *   - sukses → halaman "berhasil verifikasi" (default /auth/verified)
 *   - gagal/kedaluwarsa → /login?verify=expired (pesan ramah, bukan error mentah)
 */
export async function GET(request: NextRequest) {
  const { searchParams, origin: rawOrigin } = new URL(request.url);
  // Di balik proxy Vercel, pakai host yang diteruskan agar tak jatuh ke host internal.
  const forwardedHost = request.headers.get("x-forwarded-host");
  const forwardedProto = request.headers.get("x-forwarded-proto") ?? "https";
  const origin = forwardedHost ? `${forwardedProto}://${forwardedHost}` : rawOrigin;

  const token_hash = searchParams.get("token_hash");
  const type = searchParams.get("type") as EmailOtpType | null;
  const nextParam = searchParams.get("next");
  const next = nextParam && nextParam.startsWith("/") ? nextParam : "/auth/verified";

  if (token_hash && type) {
    const supabase = await createClient();
    const { error } = await supabase.auth.verifyOtp({ type, token_hash });
    if (!error) {
      await registerLoginSession(supabase, request.headers);
      return NextResponse.redirect(new URL(next, origin));
    }
  }

  return NextResponse.redirect(new URL("/login?verify=expired", origin));
}
