import { createServerClient } from "@supabase/ssr";
import type { SupabaseClient } from "@supabase/supabase-js";
import { NextResponse, type NextRequest } from "next/server";
import { isEmailSuperAdmin } from "@/lib/super-admin";

/** Route yang membutuhkan login Supabase Auth */
const PROTECTED_ROUTES = ["/admin", "/teacher", "/super-admin"];

/** Route yang hanya boleh diakses tanpa login (redirect jika sudah login) */
const AUTH_ROUTES = ["/login", "/register"];

const PENDING_APPROVAL_ROUTE = "/pending-approval";

function getDashboardPath(role: string) {
  // Guru mandiri (teacher_solo) memakai ulang shell /admin.
  if (role === "admin" || role === "teacher_solo") return "/admin";
  if (role === "teacher") return "/teacher";
  if (role === "super_admin") return "/super-admin";
  return "/unauthorized";
}

/** Cookie sesi Supabase (`sb-<ref>-auth-token`, bisa terpecah `.0`, `.1`). */
function isSupabaseAuthCookie(name: string) {
  return name.startsWith("sb-") && name.includes("-auth-token");
}

function hasSupabaseAuthCookie(request: NextRequest) {
  return request.cookies.getAll().some((c) => isSupabaseAuthCookie(c.name));
}

/** Hapus cookie sesi di browser (sesi sudah dicabut di server). */
function clearAuthCookies(request: NextRequest, response: NextResponse) {
  for (const c of request.cookies.getAll()) {
    if (isSupabaseAuthCookie(c.name)) response.cookies.set(c.name, "", { path: "/", maxAge: 0 });
  }
  return response;
}

/**
 * Perangkat ini sudah dikeluarkan (batas 5 perangkat admin / tombol
 * "Keluarkan" di Akun Saya / ganti kata sandi) -> ke halaman login + bersihkan
 * cookie agar /login tidak memantulkan balik ke dasbor.
 */
function redirectRevokedSession(request: NextRequest) {
  const loginUrl = new URL("/login", request.url);
  loginUrl.searchParams.set("sesi", "berakhir");
  return clearAuthCookies(request, NextResponse.redirect(loginUrl));
}

interface GateProfile {
  role: string;
  status: string;
  /** false = sesi JWT ini sudah dihapus dari auth.sessions. */
  sessionAlive: boolean;
}

/** Fungsi gerbang belum dibuat -> jangan dicoba lagi sebentar (hemat round-trip). */
let gateRpcMissingUntil = 0;

/**
 * Role + status profil + apakah sesi masih berlaku, dalam SATU panggilan
 * (dashboard_session_gate menggantikan select role, status from profiles).
 * Bila fungsi belum ada (migration_batas_sesi_admin.sql belum dijalankan) atau
 * gagal -> cara lama, sesi dianggap berlaku.
 */
async function loadGateProfile(supabase: SupabaseClient, userId: string): Promise<GateProfile | null> {
  if (Date.now() >= gateRpcMissingUntil) {
    const { data, error } = await supabase.rpc("dashboard_session_gate").maybeSingle();
    if (!error) {
      if (!data) return null;
      const row = data as { role?: unknown; status?: unknown; session_alive?: unknown };
      return {
        role: String(row.role ?? ""),
        status: String(row.status ?? ""),
        sessionAlive: row.session_alive !== false,
      };
    }
    const missing =
      error.code === "PGRST202" ||
      error.code === "42883" ||
      /could not find the function|function .* does not exist/i.test(error.message ?? "");
    if (missing) gateRpcMissingUntil = Date.now() + 5 * 60_000;
    else console.error("dashboard_session_gate gagal, pakai cara lama:", error.message);
  }

  const { data: profile } = await supabase
    .from("profiles")
    .select("role, status")
    .eq("id", userId)
    .single();
  return profile ? { role: String(profile.role), status: String(profile.status), sessionAlive: true } : null;
}

export async function updateSession(request: NextRequest) {
  // Pengunjung tanpa cookie sesi (calon pelanggan, halaman publik): pasti belum
  // login, jadi lewati pembuatan klien Supabase. Perilaku sama, CPU lebih hemat.
  if (!hasSupabaseAuthCookie(request)) {
    const { pathname } = request.nextUrl;
    if (PROTECTED_ROUTES.some((route) => pathname.startsWith(route))) {
      const loginUrl = new URL("/login", request.url);
      loginUrl.searchParams.set("redirect", pathname);
      return NextResponse.redirect(loginUrl);
    }
    return NextResponse.next({ request });
  }

  let supabaseResponse = NextResponse.next({ request });

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value }) =>
            request.cookies.set(name, value)
          );
          supabaseResponse = NextResponse.next({ request });
          cookiesToSet.forEach(({ name, value, options }) =>
            supabaseResponse.cookies.set(name, value, options)
          );
        },
      },
    }
  );

  // Refresh session — jangan hapus baris ini (getClaims → getSession me-refresh
  // token yang hampir kedaluwarsa dan menulis cookie baru lewat setAll di atas).
  // Hemat egress Auth: getClaims memverifikasi JWT secara LOKAL (kunci publik
  // ES256, JWKS di-cache 10 menit), tidak memanggil server Auth tiap request
  // seperti getUser(). Peran & status tetap dicek dari tabel profiles di bawah.
  const { data: claimsData, error: claimsError } = await supabase.auth.getClaims();
  let user: { id: string; email?: string } | null = null;
  if (claimsError) {
    // Jaring pengaman: verifikasi lokal gagal (mis. JWKS tak terjangkau) → cara lama.
    const {
      data: { user: authUser },
    } = await supabase.auth.getUser();
    user = authUser ? { id: authUser.id, email: authUser.email } : null;
  } else if (claimsData?.claims?.sub) {
    const claims = claimsData.claims;
    user = { id: claims.sub, email: typeof claims.email === "string" ? claims.email : undefined };
  }

  const pathname = request.nextUrl.pathname;

  // Cek apakah route ini membutuhkan autentikasi
  const isProtected = PROTECTED_ROUTES.some((route) =>
    pathname.startsWith(route)
  );

  // Jika route dilindungi dan belum login → redirect ke /login
  if (isProtected && !user) {
    const loginUrl = new URL("/login", request.url);
    loginUrl.searchParams.set("redirect", pathname);
    return NextResponse.redirect(loginUrl);
  }

  if (isProtected && user) {
    const profile = await loadGateProfile(supabase, user.id);

    if (profile && !profile.sessionAlive) {
      return redirectRevokedSession(request);
    }

    if (!profile) {
      return NextResponse.redirect(new URL("/unauthorized", request.url));
    }

    if (profile.status !== "active") {
      return NextResponse.redirect(
        new URL(PENDING_APPROVAL_ROUTE, request.url)
      );
    }

    // /admin dipakai admin sekolah DAN guru mandiri (teacher_solo).
    // Halaman khusus sekolah (mis. /admin/teachers) dijaga di level halaman.
    if (
      pathname.startsWith("/admin") &&
      profile.role !== "admin" &&
      profile.role !== "teacher_solo"
    ) {
      return NextResponse.redirect(new URL("/unauthorized", request.url));
    }

    if (pathname.startsWith("/teacher") && profile.role !== "teacher") {
      return NextResponse.redirect(new URL("/unauthorized", request.url));
    }

    // Super admin: WAJIB role super_admin DAN email di allowlist (fail-closed).
    if (
      pathname.startsWith("/super-admin") &&
      !(profile.role === "super_admin" && isEmailSuperAdmin(user.email))
    ) {
      return NextResponse.redirect(new URL("/unauthorized", request.url));
    }
  }

  // Jika sudah login dan mengakses /login → redirect ke dashboard
  const isAuthRoute = AUTH_ROUTES.some((route) =>
    pathname.startsWith(route)
  );

  if (isAuthRoute && user) {
    // Ambil role dari profile untuk menentukan redirect
    const profile = await loadGateProfile(supabase, user.id);

    // Sesi sudah dicabut -> tetap di halaman login (tanpa memantul ke dasbor).
    if (profile && !profile.sessionAlive) {
      return clearAuthCookies(request, supabaseResponse);
    }

    if (profile?.status === "active") {
      return NextResponse.redirect(
        new URL(getDashboardPath(profile.role), request.url)
      );
    }

    if (profile) {
      return NextResponse.redirect(
        new URL(PENDING_APPROVAL_ROUTE, request.url)
      );
    }

    // Profil tidak ditemukan → unauthorized
    return NextResponse.redirect(new URL("/unauthorized", request.url));
  }

  if (pathname.startsWith(PENDING_APPROVAL_ROUTE) && user) {
    const profile = await loadGateProfile(supabase, user.id);

    if (profile && !profile.sessionAlive) {
      return redirectRevokedSession(request);
    }

    if (profile?.status === "active") {
      return NextResponse.redirect(
        new URL(getDashboardPath(profile.role), request.url)
      );
    }
  }

  return supabaseResponse;
}
