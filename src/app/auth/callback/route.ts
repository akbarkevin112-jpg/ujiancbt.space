import { type NextRequest, NextResponse } from "next/server";
import { createClient, createServiceClient } from "@/lib/supabase/server";
import { getDashboardPath } from "@/lib/auth";
import { recordAuditEvent } from "@/lib/security/audit-log";
import { registerLoginSession } from "@/lib/services/login-devices";
import { createSoloTeacherTenant } from "@/lib/services/solo-tenant";
import { teacherQuotaError } from "@/lib/entitlements";
import { notifyAdminsTeacherWaiting } from "@/lib/services/teacher-quota";

/**
 * Callback OAuth (Google) — tukar code jadi sesi, lalu arahkan sesuai profil:
 * - sudah punya profil aktif                    -> dashboard
 * - profil belum aktif                          -> /pending-approval
 * - belum punya profil + cookie undangan valid  -> gabung sebagai GURU ke sekolah pengundang
 * - belum punya profil + niat 'solo'            -> buat tenant Guru Mandiri (teacher_solo) -> /admin
 * - belum punya profil tanpa niat               -> /onboarding/complete-school (signup sekolah baru)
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

  const inviteToken = request.cookies.get("invite_token")?.value;
  const signupIntent = request.cookies.get("signup_intent")?.value;
  // Helper: redirect sekaligus bersihkan cookie niat.
  const go = (path: string) => {
    const res = NextResponse.redirect(new URL(path, origin));
    if (inviteToken) res.cookies.set("invite_token", "", { path: "/", maxAge: 0 });
    if (signupIntent) res.cookies.set("signup_intent", "", { path: "/", maxAge: 0 });
    return res;
  };

  if (errorDesc) return go("/login?error=oauth");
  if (!code) return go("/login");

  const supabase = await createClient();
  const { error } = await supabase.auth.exchangeCodeForSession(code);
  if (error) return go("/login?error=oauth");

  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return go("/login?error=oauth");

  // Catat perangkat ini; admin sekolah: perangkat lama di atas batas 5 keluar.
  await registerLoginSession(supabase, request.headers);

  const { data: profile } = await supabase
    .from("profiles")
    .select("role, status")
    .eq("id", user.id)
    .maybeSingle();

  if (profile) {
    if (profile.status !== "active") return go("/pending-approval");
    return go(getDashboardPath(profile.role));
  }

  // Belum punya profil. Jika datang dari undangan guru → gabung ke sekolah pengundang.
  if (inviteToken) {
    const svc = createServiceClient();
    // select * agar aman bila kolom reusable/redeemed_count belum dimigrasi.
    const { data: invite } = await svc
      .from("teacher_invites")
      .select("*")
      .eq("token", inviteToken)
      .maybeSingle();

    // Link permanen (reusable): valid berkali-kali, tanpa kedaluwarsa.
    // expires_at null = tanpa batas waktu (jangan dianggap kedaluwarsa).
    const reusable = invite?.reusable === true;
    const notExpired = !invite?.expires_at || new Date(invite.expires_at).getTime() >= Date.now();
    const valid = !!invite && (reusable || !invite.used_at) && notExpired;
    if (valid && invite) {
      const meta = user.user_metadata as { full_name?: string; name?: string } | null;
      const fullName = meta?.full_name || meta?.name || user.email || "Guru";
      // Kuota akun guru paket penuh → akun tetap dibuat tapi menunggu admin.
      const quotaFull = (await teacherQuotaError(invite.institution_id)) !== null;
      const { error: profErr } = await svc.from("profiles").insert({
        id: user.id,
        role: "teacher",
        status: quotaFull ? "pending" : "active",
        full_name: fullName,
        institution_id: invite.institution_id,
      });
      if (!profErr) {
        if (reusable) {
          // Link permanen: JANGAN tandai terpakai — biarkan dipakai guru berikutnya.
          await svc
            .from("teacher_invites")
            .update({ redeemed_count: (Number(invite.redeemed_count) || 0) + 1 })
            .eq("id", invite.id);
        } else {
          await svc
            .from("teacher_invites")
            .update({ used_at: new Date().toISOString(), used_by: user.id })
            .eq("id", invite.id);
        }
        await recordAuditEvent({
          eventType: "teacher_joined_via_invite",
          actorUserId: user.id,
          metadata: { institution_id: invite.institution_id, via: "google" },
        });
        if (quotaFull) {
          await notifyAdminsTeacherWaiting(invite.institution_id, fullName);
          return go("/pending-approval");
        }
        // Akun Google tanpa form → minta nomor HP/WA dulu (wajib sejak 2 Des 2026).
        return go("/onboarding/nomor-hp?next=/teacher");
      }
    }
    // Undangan tak valid / gagal → fallback ke onboarding sekolah baru.
  }

  // Daftar via Google dari tab "Guru Mandiri" → buat tenant individual + teacher_solo.
  if (signupIntent === "solo") {
    const svc = createServiceClient();
    const meta = user.user_metadata as { full_name?: string; name?: string } | null;
    const fullName = meta?.full_name || meta?.name || user.email || "Guru";
    const created = await createSoloTeacherTenant(svc, { userId: user.id, fullName, via: "google" });
    if (created.ok) return go("/onboarding/nomor-hp?next=/admin");
    // gagal (mis. kolom belum dimigrasi) → jatuh ke onboarding sekolah sebagai fallback aman.
  }

  return go("/onboarding/complete-school");
}
