/**
 * Unduhan Safe Exam Browser (SEB) + deteksi apakah halaman dibuka dari SEB.
 * Satu sumber link supaya cukup ganti di sini bila file installer diperbarui.
 */
export const SEB_DOWNLOAD = {
  /** Installer Windows yang disediakan pengelola (Google Drive). */
  windowsUrl: "https://drive.google.com/file/d/1PXno3qJiUmb4o02Z6AYwinVQnc5VZiS0/view?usp=sharing",
  windowsVersion: "3.10.1",
  /** Halaman unduhan resmi — cadangan bila Drive bermasalah, dan untuk macOS/iPad. */
  officialUrl: "https://safeexambrowser.org/download_en.html",
} as const;

/**
 * SEB menambahkan "SEB/<versi>" ke user-agent bawaan (Windows, macOS, iOS).
 * Config .seb dari /api/seb/generate tidak mengubah user-agent, jadi penanda
 * ini selalu ada saat siswa membuka portal lewat SEB.
 */
export function isSebUserAgent(userAgent: string | null | undefined): boolean {
  return /\bSEB\/\d/i.test(userAgent ?? "");
}
