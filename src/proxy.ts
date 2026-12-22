import { type NextRequest } from "next/server";
import { updateSession } from "@/lib/supabase/middleware";

// Next.js 16: konvensi "middleware" diganti "proxy" (perilaku identik).
// Gerbang auth: refresh sesi Supabase + proteksi route (lihat updateSession).
export async function proxy(request: NextRequest) {
  return await updateSession(request);
}

export const config = {
  matcher: [
    /*
     * Proxy = satu pemanggilan fungsi Vercel (kena kuota CPU) per request, jadi
     * hanya jalan di route yang memakai login Supabase. DIKECUALIKAN:
     * - _next/static, _next/image, favicon.ico, sitemap.xml, robots.txt
     * - file statis berekstensi (gambar, apk, docx, json, manifest, font)
     * - halaman & aksi siswa (/exam/…), /seb-quit, /api/seb/… — siswa masuk
     *   lewat token, tidak memakai sesi Supabase Auth. Tiap simpan jawaban
     *   dulu ikut memicu proxy.
     * - webhook pembayaran (/api/mayar/…, /api/ipaymu/…)
     * - cron harian Vercel (/api/cron/…) — pakai CRON_SECRET, bukan sesi login
     */
    "/((?!_next/static|_next/image|favicon.ico|sitemap.xml|robots.txt|exam(?:/|$)|seb-quit|api/seb/|api/mayar/|api/ipaymu/|api/cron/|.*\\.(?:png|jpe?g|gif|webp|avif|svg|ico|apk|docx?|xlsx?|pdf|json|txt|xml|webmanifest|mp4|webm|woff2?)$).*)",
  ],
};
