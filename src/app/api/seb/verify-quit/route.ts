import { NextResponse } from "next/server";
import { createServiceClient } from "@/lib/supabase/server";
import { consumeRateLimit, getClientIpFromHeaders } from "@/lib/security/rate-limit";
import { recordAuditEvent } from "@/lib/security/audit-log";

const FINAL_STATUSES = ["submitted", "time_expired", "exit_verified"];

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { code, sessionId } = body;

    if (!sessionId || typeof sessionId !== "string") {
      return NextResponse.json({ error: "Sesi ujian tidak valid" }, { status: 400 });
    }

    if (!code || typeof code !== "string" || code.trim().length < 4) {
      return NextResponse.json({ error: "Kode tidak valid" }, { status: 400 });
    }

    const clientIp = getClientIpFromHeaders(request.headers);
    const rateLimit = await consumeRateLimit({
      scope: "seb_verify_quit_by_session_ip",
      identifier: `${sessionId}:${clientIp}`,
      maxAttempts: 8,
      windowSeconds: 300,
      blockSeconds: 900,
    });

    if (!rateLimit.allowed) {
      await recordAuditEvent({
        eventType: "seb_quit_rate_limited",
        sessionId,
      });
      return NextResponse.json(
        {
          error: `Terlalu banyak percobaan kode. Coba lagi sekitar ${rateLimit.retryAfterSeconds ?? 900} detik.`,
        },
        { status: 429 }
      );
    }

    const supabase = createServiceClient();
    const normalizedCode = code.trim().toUpperCase();

    const { data: session, error: sessionError } = await supabase
      .from("student_sessions")
      .select("id, exam_id, status, waktu_selesai_pengerjaan")
      .eq("id", sessionId)
      .single();

    if (sessionError || !session) {
      return NextResponse.json(
        { error: "Sesi ujian tidak ditemukan" },
        { status: 400 }
      );
    }

    if (!FINAL_STATUSES.includes(session.status)) {
      return NextResponse.json(
        { error: "SEB hanya bisa ditutup setelah ujian selesai atau waktu habis." },
        { status: 400 }
      );
    }

    const { data: codeData, error: fetchError } = await supabase
      .from("seb_quit_codes")
      .select("id, code, exam_id, is_active, expires_at")
      .eq("exam_id", session.exam_id)
      .eq("code", normalizedCode)
      .eq("is_active", true)
      .maybeSingle();

    if (fetchError) {
      console.error("Gagal memvalidasi kode SEB per ujian:", fetchError);
      return NextResponse.json(
        { error: "Skema kode SEB per ujian belum aktif atau terjadi kesalahan server." },
        { status: 500 }
      );
    }

    if (!codeData) {
      await recordAuditEvent({
        eventType: "seb_quit_code_failed",
        examId: session.exam_id,
        sessionId: session.id,
      });
      return NextResponse.json(
        { error: "Kode salah atau tidak berlaku untuk ujian ini." },
        { status: 400 }
      );
    }

    if (codeData.expires_at && new Date(codeData.expires_at).getTime() < Date.now()) {
      await recordAuditEvent({
        eventType: "seb_quit_code_expired",
        examId: session.exam_id,
        sessionId: session.id,
      });
      return NextResponse.json(
        { error: "Kode Keluar SEB untuk ujian ini sudah kedaluwarsa." },
        { status: 400 }
      );
    }

    const now = new Date().toISOString();
    if (session.status !== "exit_verified") {
      const { error: updateError } = await supabase
        .from("student_sessions")
        .update({
          status: "exit_verified",
          waktu_selesai_pengerjaan: session.waktu_selesai_pengerjaan ?? now,
        })
        .eq("id", session.id);

      if (updateError) {
        console.error("Gagal menandai sesi keluar SEB:", updateError);
        return NextResponse.json(
          { error: "Terjadi kesalahan server saat memvalidasi sesi" },
          { status: 500 }
        );
      }
    }

    const { error: usageError } = await supabase
      .from("seb_quit_code_usages")
      .upsert(
        {
          code_id: codeData.id,
          exam_id: session.exam_id,
          session_id: session.id,
          used_at: now,
        },
        { onConflict: "session_id" }
      );

    if (usageError) {
      console.error("Gagal mencatat pemakaian kode SEB:", usageError);
      return NextResponse.json(
        { error: "Kode valid, tetapi audit pemakaian gagal dicatat." },
        { status: 500 }
      );
    }

    await recordAuditEvent({
      eventType: "seb_quit_verified",
      examId: session.exam_id,
      sessionId: session.id,
      metadata: {
        codeId: codeData.id,
      },
    });

    return NextResponse.json({ success: true, message: "Kode berhasil diverifikasi" });
  } catch (err: any /* eslint-disable-line @typescript-eslint/no-explicit-any */) {
    console.error("SEB verify quit error:", err);
    return NextResponse.json(
      { error: "Kesalahan server internal" },
      { status: 500 }
    );
  }
}
