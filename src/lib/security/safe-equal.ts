import crypto from "node:crypto";

/**
 * Bandingkan dua string secara timing-safe (mis. verifikasi API key/secret
 * header). Aman dipakai untuk panjang string yang berbeda (tidak melempar).
 */
export function safeEqual(a: string, b: string): boolean {
  const bufA = Buffer.from(a, "utf8");
  const bufB = Buffer.from(b, "utf8");
  if (bufA.length !== bufB.length) return false;
  try {
    return crypto.timingSafeEqual(bufA, bufB);
  } catch {
    return false;
  }
}
