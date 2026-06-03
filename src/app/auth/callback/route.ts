import { type NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { getDashboardPath } from "@/lib/auth";

/**
 * Callback OAuth (Google) — tukar code jadi sesi, lalu arahkan sesuai profil:
 * - belum punya profil  -> /onboarding/complete-school (Google signup baru)
 * - profil belum aktif  -> /pending-approval
 * - aktif               -> dashboard sesuai role
 */
export async function GET(request: NextRequest) {
  const { searchParams, origin: rawOrigin } = new URL(request.url);
  const code = searchParams.get("code");
  const errorDesc = searchParams.get("error_description");

  // Di balik proxy Vercel, gunakan host yang diteruskan agar redirect tidak
  // jatuh ke localhost / host internal.
  const forwardedHost = request.headers.get("x-forwarded-host");
  const forwardedProto = request.headers.get("x-forwarded-proto") ?? "https";
  const origin = forwardedHost ? `${forwardedProto}://${forwardedHost}` : rawOrigin;

  if (errorDesc) {
    return NextResponse.redirect(new URL("/login?error=oauth", origin));
  }
  if (!code) {
    return NextResponse.redirect(new URL("/login", origin));
  }

  const supabase = await createClient();
  const { error } = await supabase.auth.exchangeCodeForSession(code);
  if (error) {
    return NextResponse.redirect(new URL("/login?error=oauth", origin));
  }

  const { data: { user } } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.redirect(new URL("/login?error=oauth", origin));
  }

  const { data: profile } = await supabase
    .from("profiles")
    .select("role, status")
    .eq("id", user.id)
    .maybeSingle();

  if (!profile) {
    return NextResponse.redirect(new URL("/onboarding/complete-school", origin));
  }
  if (profile.status !== "active") {
    return NextResponse.redirect(new URL("/pending-approval", origin));
  }
  return NextResponse.redirect(new URL(getDashboardPath(profile.role), origin));
}
