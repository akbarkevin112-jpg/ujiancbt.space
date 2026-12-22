import { describe, it, expect } from "vitest";
import {
  chunk,
  cleanupCutoffs,
  isCronAuthorized,
  runDailyCleanup,
  type CleanupClient,
} from "@/lib/services/daily-cleanup";

type Err = { code?: string; message?: string } | null;

function fakeClient(opts: {
  claims?: Array<{ data: unknown; error: Err }>;
  removeError?: Err;
  deleteError?: Err;
}) {
  const log = {
    deletes: [] as Array<{ table: string; lt: [string, string]; or?: string }>,
    removed: [] as string[][],
    requeued: [] as string[][],
    rpcCalls: 0,
  };
  const claims = [...(opts.claims ?? [])];
  const client: CleanupClient = {
    from(table) {
      return {
        delete() {
          return {
            lt(column, value) {
              const entry: { table: string; lt: [string, string]; or?: string } = { table, lt: [column, value] };
              log.deletes.push(entry);
              const result = { count: 3, error: opts.deleteError ?? null };
              return Object.assign(Promise.resolve(result), {
                or(filter: string) {
                  entry.or = filter;
                  return Promise.resolve(result);
                },
              });
            },
          };
        },
        upsert(rows) {
          log.requeued.push(rows.map((r) => r.name));
          return Promise.resolve({ error: null });
        },
      };
    },
    rpc() {
      log.rpcCalls++;
      return Promise.resolve(claims.shift() ?? { data: [], error: null });
    },
    storage: {
      from() {
        return {
          remove(paths) {
            log.removed.push(paths);
            return Promise.resolve({ error: opts.removeError ?? null });
          },
        };
      },
    },
  };
  return { client, log };
}

describe("isCronAuthorized", () => {
  it("menolak bila secret belum diatur atau header salah", () => {
    expect(isCronAuthorized("Bearer x", undefined)).toBe(false);
    expect(isCronAuthorized(null, "rahasia")).toBe(false);
    expect(isCronAuthorized("Bearer salah", "rahasia")).toBe(false);
    expect(isCronAuthorized("rahasia", "rahasia")).toBe(false);
  });
  it("menerima header Bearer yang cocok", () => {
    expect(isCronAuthorized("Bearer rahasia", "rahasia")).toBe(true);
  });
});

describe("cleanupCutoffs & chunk", () => {
  it("batas waktu: rate-limit 2 hari, notifikasi 90 hari, log 180 hari", () => {
    const c = cleanupCutoffs(new Date("2026-12-23T00:00:00.000Z"));
    expect(c.rateLimit).toBe("2026-12-21T00:00:00.000Z");
    expect(c.notifications).toBe("2026-09-24T00:00:00.000Z");
    expect(c.audit).toBe("2026-06-26T00:00:00.000Z");
  });
  it("memecah daftar", () => {
    expect(chunk([1, 2, 3, 4, 5], 2)).toEqual([[1, 2], [3, 4], [5]]);
    expect(chunk([], 3)).toEqual([]);
  });
});

describe("runDailyCleanup", () => {
  it("hanya menghapus 3 tabel sampingan, rate-limit yang tak sedang diblokir", async () => {
    const { client, log } = fakeClient({});
    const res = await runDailyCleanup(client, new Date("2026-12-23T00:00:00.000Z"));
    expect(log.deletes.map((d) => d.table)).toEqual(["security_rate_limits", "notifications", "security_audit_events"]);
    expect(log.deletes[0].or).toBe("blocked_until.is.null,blocked_until.lt.2026-12-23T00:00:00.000Z");
    expect(res).toMatchObject({ rateLimits: 3, notifications: 3, auditEvents: 3, imagesRemoved: 0, errors: [] });
  });

  it("menghapus gambar yatim per 100 file", async () => {
    const names = Array.from({ length: 150 }, (_, i) => `1700000000${String(i).padStart(3, "0")}-a.png`);
    const { client, log } = fakeClient({ claims: [{ data: names, error: null }] });
    const res = await runDailyCleanup(client);
    expect(log.removed.map((p) => p.length)).toEqual([100, 50]);
    expect(res.imagesRemoved).toBe(150);
    expect(log.rpcCalls).toBe(1);
  });

  it("gagal hapus di Storage → nama dikembalikan ke antrean", async () => {
    const { client, log } = fakeClient({
      claims: [{ data: ["1700000000001-a.png"], error: null }],
      removeError: { message: "boom" },
    });
    const res = await runDailyCleanup(client);
    expect(log.requeued).toEqual([["1700000000001-a.png"]]);
    expect(res.imagesRemoved).toBe(0);
    expect(res.errors[0]).toContain("boom");
  });

  it("migrasi belum dijalankan → langkah gambar dilewati tanpa galat", async () => {
    const { client, log } = fakeClient({ claims: [{ data: null, error: { code: "PGRST202", message: "not found" } }] });
    const res = await runDailyCleanup(client);
    expect(res.imagesRemoved).toBeNull();
    expect(res.errors).toEqual([]);
    expect(log.removed).toEqual([]);
  });

  it("galat hapus tabel dicatat, langkah lain tetap jalan", async () => {
    const { client } = fakeClient({ deleteError: { message: "timeout" } });
    const res = await runDailyCleanup(client);
    expect(res.notifications).toBeNull();
    expect(res.errors.length).toBe(3);
    expect(res.imagesRemoved).toBe(0);
  });
});
