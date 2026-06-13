import { NextResponse } from "next/server";
import { createServiceClient } from "@/lib/supabase/server";
import { getActiveUser } from "@/lib/auth";

/**
 * Daftarkan token FCM perangkat milik admin/guru yang sedang login.
 * Dipanggil otomatis oleh shell APK (PUSH_SHIM) setiap kali halaman dimuat
 * di dalam aplikasi. Sesi diverifikasi lewat cookie Supabase (getActiveUser).
 *
 * Defensif: bila tabel push_tokens belum dimigrasi (42P01) → balas pending,
 * jangan error keras (fitur opsional).
 */
export async function POST(request: Request) {
  try {
    const session = await getActiveUser();
    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = (await request.json().catch(() => null)) as
      | { token?: unknown; platform?: unknown }
      | null;
    const token = typeof body?.token === "string" ? body.token.trim() : "";
    const platform =
      typeof body?.platform === "string" && body.platform ? body.platform : "android";

    if (!token) {
      return NextResponse.json({ error: "Token tidak valid" }, { status: 400 });
    }

    const svc = createServiceClient();
    const { error } = await svc.from("push_tokens").upsert(
      {
        token,
        user_id: session.user.id,
        platform,
        updated_at: new Date().toISOString(),
      },
      { onConflict: "token" }
    );

    if (error) {
      if (error.code === "42P01") {
        return NextResponse.json({ ok: false, pending: true });
      }
      console.error("push register error:", error);
      return NextResponse.json({ error: "Gagal mendaftar" }, { status: 500 });
    }

    return NextResponse.json({ ok: true });
  } catch (e) {
    console.error("push register exception:", e);
    return NextResponse.json({ error: "Internal Server Error" }, { status: 500 });
  }
}
