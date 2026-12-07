/**
 * Aturan foto profil — murni (tanpa DB) supaya mudah diuji.
 *
 * Foto disimpan di bucket publik `question-images` dengan awalan
 * `avatars/<userId>-...` (nama unik per unggahan → aman di-cache CDN lama).
 */

export const AVATAR_BUCKET = "question-images";
export const AVATAR_PREFIX = "avatars/";
/** Foto sudah diperkecil di browser (±256 px), jadi batas ini longgar. */
export const AVATAR_MAX_BYTES = 512 * 1024;
export const AVATAR_ALLOWED_TYPES = ["image/webp", "image/jpeg", "image/png"] as const;

export function avatarFileName(userId: string, contentType: string, nowMs: number = Date.now(), rand: string = Math.random().toString(36).slice(2, 8)): string {
  const ext = contentType === "image/png" ? "png" : contentType === "image/jpeg" ? "jpg" : "webp";
  return `${AVATAR_PREFIX}${userId}-${nowMs}-${rand}.${ext}`;
}

/**
 * Path objek storage milik `userId` dari URL publik foto, atau null bila URL
 * bukan foto profil pengguna ini (jangan pernah menghapus file lain).
 */
export function ownAvatarPath(url: string | null | undefined, userId: string, supabaseUrl: string | undefined): string | null {
  if (!url || !supabaseUrl || !userId) return null;
  try {
    const parsed = new URL(url);
    if (parsed.host !== new URL(supabaseUrl).host) return null;
    const marker = `/storage/v1/object/public/${AVATAR_BUCKET}/`;
    if (!parsed.pathname.startsWith(marker)) return null;
    const path = decodeURIComponent(parsed.pathname.slice(marker.length));
    if (!path.startsWith(`${AVATAR_PREFIX}${userId}-`) || path.includes("..")) return null;
    return path;
  } catch {
    return null;
  }
}
