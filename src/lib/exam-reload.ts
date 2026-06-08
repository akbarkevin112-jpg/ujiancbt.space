/**
 * Helper "muat ulang halaman" yang AMAN untuk layar ujian siswa.
 *
 * Refresh biasa di tengah ujian diperlakukan sistem anti-curang sebagai
 * pelanggaran:
 *   1. AntiCheatGuard mengunci layar saat fokus hilang / keluar fullscreen /
 *      tab disembunyikan — ketiganya ikut terpicu saat halaman dimuat ulang.
 *   2. ExamShell memasang `beforeunload` → dialog konfirmasi bawaan browser.
 *   3. Server menandai sesi `resumed` (status sudah `in_progress`) → layar
 *      ter-render terkunci dari SSR dan dicatat sebagai pelanggaran "reload".
 *
 * Helper ini menandai bahwa reload memang DISENGAJA siswa lewat tombol
 * "Muat ulang", sehingga ketiga mekanisme di atas dilewati untuk reload itu:
 *   - AntiCheatGuard melewati pelacakan blur/fullscreen/visibility sesaat
 *     selama navigasi reload (cek `isIntentionalReloadInFlight()`).
 *   - `beforeunload` tidak memunculkan dialog bawaan browser.
 *   - server tidak menandai `resumed` (param `RELOAD_PARAM` dibaca page exam),
 *     sehingga tidak ada kunci lunak maupun catatan pelanggaran.
 *
 * Catatan keamanan: ini HANYA melonggarkan "kunci lunak" akibat reload. Kunci
 * KERAS akibat pelanggaran nyata tetap tersimpan di DB
 * (`student_sessions.locked`) dan TIDAK ikut terbuka — siswa yang benar-benar
 * melanggar tetap butuh PIN pengawas. Saat layar terkunci, tombol Muat ulang
 * juga tidak bisa ditekan (konten berada di belakang overlay kunci).
 */

/** Penanda global (lifetime hanya sampai halaman benar-benar dimuat ulang). */
const RELOAD_FLAG = "__cbtIntentionalReload";

/** Query-param penanda reload disengaja (dibaca server di page exam). */
export const RELOAD_PARAM = "c";

/** Tandai reload berikutnya sebagai disengaja siswa (panggil tepat sebelum navigasi). */
export function beginIntentionalReload(): void {
  if (typeof window === "undefined") return;
  (window as unknown as Record<string, unknown>)[RELOAD_FLAG] = true;
}

/** True bila sedang dalam proses reload yang disengaja siswa. */
export function isIntentionalReloadInFlight(): boolean {
  if (typeof window === "undefined") return false;
  return Boolean((window as unknown as Record<string, unknown>)[RELOAD_FLAG]);
}
