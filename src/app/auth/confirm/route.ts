import { type NextRequest, NextResponse } from "next/server";
import type { EmailOtpType } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/server";

/**
 * Endpoint konfirmasi email (pola Supabase SSR).
 * Email template "Confirm signup" diarahkan ke:
 *   {{ .SiteURL }}/auth/confirm?token_hash={{ .TokenHash }}&type=email&next=/login
 * Route ini memverifikasi token (set email_confirmed_at + sesi), lalu redirect.
 */
export async function GET(request: NextRequest) {
  const { searchParams, origin } = new URL(request.url);
  const token_hash = searchParams.get("token_hash");
  const type = searchParams.get("type") as EmailOtpType | null;
  const next = searchParams.get("next") ?? "/login";

  if (token_hash && type) {
    const supabase = await createClient();
    const { error } = await supabase.auth.verifyOtp({ type, token_hash });
    if (!error) {
      return NextResponse.redirect(new URL(`${next}?confirmed=1`, origin));
    }
  }

  return NextResponse.redirect(new URL("/login?error=konfirmasi_gagal", origin));
}
