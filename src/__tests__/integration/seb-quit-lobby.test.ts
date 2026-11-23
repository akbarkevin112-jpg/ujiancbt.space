import { beforeEach, describe, expect, it, vi } from "vitest";

type CodeRow = { id: string; exam_id: string; expires_at: string | null };

const state = {
  codes: [] as CodeRow[],
  queryError: null as null | { message: string },
  filters: [] as Array<{ column: string; value: unknown }>,
  rate: { device: { allowed: true } as { allowed: boolean; retryAfterSeconds?: number }, ip: { allowed: true } as { allowed: boolean; retryAfterSeconds?: number } },
};

const audit = vi.fn();

vi.mock("@/lib/security/audit-log", () => ({
  recordAuditEvent: (input: unknown) => audit(input),
}));

vi.mock("@/lib/security/rate-limit", () => ({
  getClientIpFromHeaders: () => "10.0.0.1",
  consumeRateLimit: vi.fn(async (opts: { scope: string }) => (opts.scope.endsWith("by_ip") ? state.rate.ip : state.rate.device)),
}));

vi.mock("@/lib/supabase/server", () => ({
  createServiceClient: vi.fn(() => ({
    from: vi.fn(() => {
      const query = {
        select: vi.fn(() => query),
        eq: vi.fn((column: string, value: unknown) => {
          state.filters.push({ column, value });
          return query;
        }),
        limit: vi.fn(() => Promise.resolve({ data: state.queryError ? null : state.codes, error: state.queryError })),
      };
      return query;
    }),
  })),
}));

import { POST } from "@/app/api/seb/verify-quit-lobby/route";

const req = (payload: Record<string, unknown>) =>
  new Request("http://localhost/api/seb/verify-quit-lobby", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });

const future = () => new Date(Date.now() + 3600_000).toISOString();
const past = () => new Date(Date.now() - 3600_000).toISOString();

describe("Keluar SEB dari laman token", () => {
  beforeEach(() => {
    audit.mockClear();
    state.codes = [];
    state.queryError = null;
    state.filters = [];
    state.rate = { device: { allowed: true }, ip: { allowed: true } };
  });

  it("menerima Kode Keluar SEB yang aktif (huruf kecil dinormalisasi)", async () => {
    state.codes = [{ id: "code-1", exam_id: "exam-a", expires_at: future() }];
    const res = await POST(req({ code: " sebcode1 ", deviceId: "11111111-2222-3333-4444-555555555555" }));
    expect(res.status).toBe(200);
    expect(state.filters).toEqual(
      expect.arrayContaining([
        { column: "code", value: "SEBCODE1" },
        { column: "is_active", value: true },
      ])
    );
    expect(audit).toHaveBeenCalledWith(expect.objectContaining({ eventType: "seb_quit_lobby_verified", examId: "exam-a" }));
  });

  it("menolak kode yang salah", async () => {
    const res = await POST(req({ code: "SALAH123" }));
    const body = await res.json();
    expect(res.status).toBe(400);
    expect(body.error).toContain("Kode salah");
    expect(audit).toHaveBeenCalledWith(expect.objectContaining({ eventType: "seb_quit_lobby_code_failed" }));
  });

  it("menolak kode yang sudah kedaluwarsa", async () => {
    state.codes = [{ id: "code-1", exam_id: "exam-a", expires_at: past() }];
    const res = await POST(req({ code: "SEBCODE1" }));
    const body = await res.json();
    expect(res.status).toBe(400);
    expect(body.error).toContain("kedaluwarsa");
  });

  it("memakai kode lain yang masih berlaku bila ada kode kembar yang kedaluwarsa", async () => {
    state.codes = [
      { id: "lama", exam_id: "exam-a", expires_at: past() },
      { id: "baru", exam_id: "exam-b", expires_at: null },
    ];
    const res = await POST(req({ code: "SEBCODE1" }));
    expect(res.status).toBe(200);
    expect(audit).toHaveBeenCalledWith(expect.objectContaining({ eventType: "seb_quit_lobby_verified", examId: "exam-b" }));
  });

  it("menolak kode kosong atau terlalu pendek tanpa menyentuh database", async () => {
    const res = await POST(req({ code: "ab" }));
    expect(res.status).toBe(400);
    expect(state.filters).toHaveLength(0);
  });

  it("memblokir percobaan berlebihan per perangkat atau per IP", async () => {
    state.codes = [{ id: "code-1", exam_id: "exam-a", expires_at: null }];
    state.rate.device = { allowed: false, retryAfterSeconds: 900 };
    expect((await POST(req({ code: "SEBCODE1" }))).status).toBe(429);

    state.rate.device = { allowed: true };
    state.rate.ip = { allowed: false, retryAfterSeconds: 600 };
    const res = await POST(req({ code: "SEBCODE1" }));
    expect(res.status).toBe(429);
    expect((await res.json()).error).toContain("600");
    expect(state.filters).toHaveLength(0);
  });
});
