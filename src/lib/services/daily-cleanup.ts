// Pembersihan harian (dipanggil cron /api/cron/bersih). Menjaga database &
// Storage tidak menumpuk data yang sudah tak berguna:
// - catatan rate-limit yang jendelanya sudah lewat
// - notifikasi lebih dari 90 hari
// - log keamanan lebih dari 180 hari
// - gambar soal yatim (lihat migration_bersih_otomatis.sql)
// Nilai, jawaban siswa, ujian, dan pesan TIDAK pernah disentuh.

import { safeEqual } from "@/lib/security/safe-equal";

const DAY_MS = 86_400_000;
export const NOTIFICATION_RETENTION_DAYS = 90;
export const AUDIT_RETENTION_DAYS = 180;
/** Jendela rate-limit terpanjang 24 jam → aman dihapus setelah 2 hari tanpa percobaan. */
export const RATE_LIMIT_RETENTION_DAYS = 2;
export const IMAGE_BUCKET = "question-images";
const IMAGE_BATCH = 300;
const IMAGE_MAX_BATCHES = 5;
const REMOVE_CHUNK = 100;

/** Vercel Cron mengirim `Authorization: Bearer <CRON_SECRET>`. Tanpa secret → selalu tolak. */
export function isCronAuthorized(header: string | null, secret: string | undefined): boolean {
  if (!secret || !header) return false;
  return safeEqual(header, `Bearer ${secret}`);
}

export function cleanupCutoffs(now: Date) {
  const ago = (days: number) => new Date(now.getTime() - days * DAY_MS).toISOString();
  return {
    now: now.toISOString(),
    rateLimit: ago(RATE_LIMIT_RETENTION_DAYS),
    notifications: ago(NOTIFICATION_RETENTION_DAYS),
    audit: ago(AUDIT_RETENTION_DAYS),
  };
}

export function chunk<T>(items: T[], size: number): T[][] {
  const out: T[][] = [];
  for (let i = 0; i < items.length; i += size) out.push(items.slice(i, i + size));
  return out;
}

type DbError = { code?: string; message?: string } | null;
type CountResult = PromiseLike<{ count: number | null; error: DbError }>;

/** Bagian klien Supabase (service role) yang dipakai pembersihan. */
export interface CleanupClient {
  from(table: string): {
    delete(opts: { count: "exact" }): {
      lt(column: string, value: string): CountResult & {
        or(filter: string): CountResult;
      };
    };
    upsert(rows: { name: string }[], opts: { onConflict: string; ignoreDuplicates: boolean }): PromiseLike<{ error: DbError }>;
  };
  rpc(fn: string, args: Record<string, unknown>): PromiseLike<{ data: unknown; error: DbError }>;
  storage: {
    from(bucket: string): { remove(paths: string[]): PromiseLike<{ error: DbError }> };
  };
}

export interface CleanupResult {
  rateLimits: number | null;
  notifications: number | null;
  auditEvents: number | null;
  /** null = langkah gambar dilewati (migrasi belum dijalankan / gagal). */
  imagesRemoved: number | null;
  errors: string[];
}

function isMissingFunction(error: DbError): boolean {
  if (!error) return false;
  return error.code === "PGRST202" || error.code === "42883" || (error.message ?? "").includes("claim_orphan_question_images");
}

async function removeOrphanImages(svc: CleanupClient, errors: string[]): Promise<number | null> {
  let removed = 0;
  for (let batch = 0; batch < IMAGE_MAX_BATCHES; batch++) {
    const { data, error } = await svc.rpc("claim_orphan_question_images", { p_limit: IMAGE_BATCH });
    if (error) {
      if (!isMissingFunction(error)) errors.push(`gambar: ${error.message ?? error.code}`);
      return batch === 0 ? null : removed;
    }
    const names = ((data as string[] | null) ?? []).filter((n) => typeof n === "string" && n.length > 0);
    for (const part of chunk(names, REMOVE_CHUNK)) {
      const { error: rmErr } = await svc.storage.from(IMAGE_BUCKET).remove(part);
      if (rmErr) {
        errors.push(`hapus gambar: ${rmErr.message ?? rmErr.code}`);
        // Kembalikan ke antrean supaya dicoba lagi besok.
        await svc.from("storage_cleanup_queue").upsert(part.map((name) => ({ name })), { onConflict: "name", ignoreDuplicates: true });
      } else {
        removed += part.length;
      }
    }
    if (names.length < IMAGE_BATCH) break;
  }
  return removed;
}

export async function runDailyCleanup(svc: CleanupClient, now: Date = new Date()): Promise<CleanupResult> {
  const cut = cleanupCutoffs(now);
  const errors: string[] = [];
  const counted = async (label: string, run: CountResult): Promise<number | null> => {
    const { count, error } = await run;
    if (error) {
      errors.push(`${label}: ${error.message ?? error.code}`);
      return null;
    }
    return count ?? 0;
  };

  const rateLimits = await counted(
    "rate-limit",
    svc
      .from("security_rate_limits")
      .delete({ count: "exact" })
      .lt("last_attempt_at", cut.rateLimit)
      .or(`blocked_until.is.null,blocked_until.lt.${cut.now}`)
  );
  const notifications = await counted(
    "notifikasi",
    svc.from("notifications").delete({ count: "exact" }).lt("created_at", cut.notifications)
  );
  const auditEvents = await counted(
    "log keamanan",
    svc.from("security_audit_events").delete({ count: "exact" }).lt("created_at", cut.audit)
  );
  const imagesRemoved = await removeOrphanImages(svc, errors);

  return { rateLimits, notifications, auditEvents, imagesRemoved, errors };
}
