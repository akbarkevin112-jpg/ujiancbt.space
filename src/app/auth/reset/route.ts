import { type NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { registerLoginSession } from "@/lib/services/login-devices";

/**
 * Tujuan tautan reset password dari email. Tukar code/token_hash (tipe recovery)
 * jadi sesi sementara, lalu arahkan ke halaman set password baru.
 */
export async function GET(request: NextRequest) {
  const { searchParams, origin: rawOrigin } = new URL(request.url);
  const code = searchParams.get("code");
  const tokenHash = searchParams.get("token_hash");
  const errorDesc = searchParams.get("error_description");

  const forwardedHost = request.headers.get("x-forwarded-host");
  const forwardedProto = request.headers.get("x-forwarded-proto") ?? "https";
  const origin = forwardedHost ? `${forwardedProto}://${forwardedHost}` : rawOrigin;

  const expired = new URL("/forgot-password?error=expired", origin);

  if (errorDesc) return NextResponse.redirect(expired);

  const supabase = await createClient();

  if (code) {
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (error) return NextResponse.redirect(expired);
  } else if (tokenHash) {
    const { error } = await supabase.auth.verifyOtp({ token_hash: tokenHash, type: "recovery" });
    if (error) return NextResponse.redirect(expired);
  } else {
    return NextResponse.redirect(new URL("/forgot-password", origin));
  }

  await registerLoginSession(supabase, request.headers);
  return NextResponse.redirect(new URL("/reset-password", origin));
}
