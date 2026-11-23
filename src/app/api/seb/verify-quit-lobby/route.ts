import { NextResponse } from "next/server";
import { createServiceClient } from "@/lib/supabase/server";
import { consumeRateLimit, getClientIpFromHeaders } from "@/lib/security/rate-limit";
import { recordAuditEvent } from "@/lib/security/audit-log";

/**
 * Keluar dari SEB saat siswa masih di laman token (/exam), belum punya sesi ujian.
 *
 * Tetap wajib Kode Keluar SEB dari pengawas (kode aktif & belum kedaluwarsa dari ujian
 * mana pun), jadi siswa tidak bisa keluar sendiri. Berhasil → klien membuka quitURL
 * (/api/seb/quit-trigger) dan SEB menutup diri.
 *
 * Batas percobaan: per perangkat (ketat) DAN per IP (longgar, karena satu lab sekolah
 * biasanya berbagi satu IP publik). Ruang kode 32^8 sangat besar, jadi tebak-tebakan
 * tidak realistis di bawah dua batas ini.
 */
export async function POST(request: Request) {
  try {
    const body = await request.json().catch(() => ({}));
    const code = typeof body?.code === "string" ? body.code.trim().toUpperCase() : "";
    const deviceId =
      typeof body?.deviceId === "string" && /^[A-Za-z0-9-]{8,64}$/.test(body.deviceId) ? body.deviceId : "tanpa-id";

    if (code.length < 4 || code.length > 16) {
      return NextResponse.json({ error: "Kode tidak valid" }, { status: 400 });
    }

    const clientIp = getClientIpFromHeaders(request.headers);
    const [perDevice, perIp] = await Promise.all([
      consumeRateLimit({
        scope: "seb_quit_lobby_by_device",
        identifier: `${deviceId}:${clientIp}`,
        maxAttempts: 8,
        windowSeconds: 300,
        blockSeconds: 900,
      }),
      consumeRateLimit({
        scope: "seb_quit_lobby_by_ip",
        identifier: clientIp,
        maxAttempts: 60,
        windowSeconds: 300,
        blockSeconds: 600,
      }),
    ]);
    const limited = !perDevice.allowed ? perDevice : !perIp.allowed ? perIp : null;
    if (limited) {
      await recordAuditEvent({ eventType: "seb_quit_lobby_rate_limited", metadata: { deviceId } });
      return NextResponse.json(
        { error: `Terlalu banyak percobaan kode. Coba lagi sekitar ${limited.retryAfterSeconds ?? 900} detik.` },
        { status: 429 }
      );
    }

    const supabase = createServiceClient();
    const { data: codes, error } = await supabase
      .from("seb_quit_codes")
      .select("id, exam_id, expires_at")
      .eq("code", code)
      .eq("is_active", true)
      .limit(5);

    if (error) {
      console.error("Gagal memvalidasi Kode Keluar SEB (laman token):", error);
      return NextResponse.json({ error: "Terjadi kesalahan server. Coba lagi." }, { status: 500 });
    }

    const now = Date.now();
    const list = (codes ?? []) as { id: string; exam_id: string; expires_at: string | null }[];
    const valid = list.find((c) => !c.expires_at || new Date(c.expires_at).getTime() >= now);

    if (!valid) {
      await recordAuditEvent({
        eventType: list.length ? "seb_quit_lobby_code_expired" : "seb_quit_lobby_code_failed",
        examId: list[0]?.exam_id ?? null,
        metadata: { deviceId },
      });
      return NextResponse.json(
        {
          error: list.length
            ? "Kode Keluar SEB ini sudah kedaluwarsa. Minta pengawas membuat kode baru di menu Kode SEB."
            : "Kode salah atau sudah tidak berlaku. Minta Kode Keluar SEB kepada pengawas.",
        },
        { status: 400 }
      );
    }

    await recordAuditEvent({
      eventType: "seb_quit_lobby_verified",
      examId: valid.exam_id,
      metadata: { codeId: valid.id, deviceId },
    });

    return NextResponse.json({ success: true });
  } catch (err) {
    console.error("SEB verify quit (laman token) error:", err);
    return NextResponse.json({ error: "Kesalahan server internal" }, { status: 500 });
  }
}
