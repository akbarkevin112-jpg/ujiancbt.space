/**
 * Aturan percobaan ulang autosave jawaban siswa. Murni (tanpa DOM/DB) supaya bisa diuji.
 *
 * WiFi sekolah sering putus-sambung saat ratusan laptop aktif. Dulu simpan yang gagal
 * hanya memunculkan pesan merah, dan jawaban baru tersimpan kalau siswa mengubahnya lagi.
 */

/** Jeda sebelum percobaan ke-1, ke-2, dst. Setelah habis, tetap tiap 30 detik selama ujian berjalan. */
export const SAVE_RETRY_DELAYS_MS = [2_000, 5_000, 10_000, 20_000, 30_000];

export function saveRetryDelay(attempt: number): number {
  const i = Math.min(Math.max(Math.floor(attempt), 0), SAVE_RETRY_DELAYS_MS.length - 1);
  return SAVE_RETRY_DELAYS_MS[i];
}

/**
 * Pesan dari saveAnswer yang berarti gangguan sementara (database/jaringan server).
 * Penolakan lain (waktu habis, sesi tidak aktif, pilihan tidak valid) akan ditolak lagi
 * bila diulang, jadi tidak dicoba ulang.
 */
const TRANSIENT_SAVE_ERRORS = ["Gagal menyimpan jawaban"];

/**
 * @param message pesan error dari server, atau undefined bila permintaan putus/terlempar
 *                (koneksi terputus, timeout, server 5xx).
 */
export function isRetryableSaveError(message: string | null | undefined): boolean {
  if (!message) return true;
  return TRANSIENT_SAVE_ERRORS.includes(message);
}
