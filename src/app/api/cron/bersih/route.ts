import { NextResponse } from "next/server";
import { createServiceClient } from "@/lib/supabase/server";
import { isCronAuthorized, runDailyCleanup, type CleanupClient } from "@/lib/services/daily-cleanup";

/**
 * Cron harian Vercel (lihat vercel.json): bersihkan data sampingan & gambar
 * soal yatim. Hanya bisa dipanggil dengan header CRON_SECRET.
 */
export async function GET(request: Request) {
  if (!isCronAuthorized(request.headers.get("authorization"), process.env.CRON_SECRET)) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }

  const result = await runDailyCleanup(createServiceClient() as unknown as CleanupClient);
  console.log("[cron/bersih]", JSON.stringify(result));
  return NextResponse.json(result, { status: result.errors.length > 0 ? 207 : 200 });
}
