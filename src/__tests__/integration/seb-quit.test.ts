import { beforeEach, describe, expect, it, vi } from "vitest";

type QueryResult<T> = { data: T | null; error: null | { message: string; code?: string } };

const mockState = {
  sessionResult: {
    data: {
      id: "session-1",
      exam_id: "exam-a",
      status: "submitted",
      waktu_selesai_pengerjaan: "2026-06-01T10:00:00.000Z",
    },
    error: null,
  } as QueryResult<Record<string, string | null>>,
  codeResult: {
    data: {
      id: "code-1",
      code: "SEBCODE1",
      exam_id: "exam-a",
      is_active: true,
      expires_at: null,
    },
    error: null,
  } as QueryResult<Record<string, string | boolean | null>>,
  updateResult: { error: null } as { error: null | { message: string } },
  usageResult: { error: null } as { error: null | { message: string } },
  updates: [] as Array<{ table: string; payload: Record<string, unknown> }>,
  upserts: [] as Array<{ table: string; payload: Record<string, unknown>; options: Record<string, unknown> }>,
  filters: [] as Array<{ table: string; column: string; value: unknown; mode: string }>,
};

function makeQuery(table: string) {
  let mode = "select";
  const query = {
    select: vi.fn(() => {
      mode = "select";
      return query;
    }),
    update: vi.fn((payload: Record<string, unknown>) => {
      mode = "update";
      mockState.updates.push({ table, payload });
      return query;
    }),
    upsert: vi.fn((payload: Record<string, unknown>, options: Record<string, unknown>) => {
      mockState.upserts.push({ table, payload, options });
      return Promise.resolve(mockState.usageResult);
    }),
    eq: vi.fn((column: string, value: unknown) => {
      mockState.filters.push({ table, column, value, mode });
      if (mode === "update") {
        return Promise.resolve(mockState.updateResult);
      }
      return query;
    }),
    single: vi.fn(() => Promise.resolve(mockState.sessionResult)),
    maybeSingle: vi.fn(() => Promise.resolve(mockState.codeResult)),
  };
  return query;
}

const mockSupabase = {
  from: vi.fn((table: string) => makeQuery(table)),
};

vi.mock("@/lib/supabase/server", () => ({
  createServiceClient: vi.fn(() => mockSupabase),
}));

import { POST } from "@/app/api/seb/verify-quit/route";

function makeRequest(payload: Record<string, unknown>) {
  return new Request("http://localhost/api/seb/verify-quit", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
}

describe("SEB quit verification", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockState.sessionResult = {
      data: {
        id: "session-1",
        exam_id: "exam-a",
        status: "submitted",
        waktu_selesai_pengerjaan: "2026-06-01T10:00:00.000Z",
      },
      error: null,
    };
    mockState.codeResult = {
      data: {
        id: "code-1",
        code: "SEBCODE1",
        exam_id: "exam-a",
        is_active: true,
        expires_at: null,
      },
      error: null,
    };
    mockState.updateResult = { error: null };
    mockState.usageResult = { error: null };
    mockState.updates = [];
    mockState.upserts = [];
    mockState.filters = [];
  });

  it("menolak kode dari ujian lain", async () => {
    mockState.codeResult = { data: null, error: null };

    const response = await POST(makeRequest({ sessionId: "session-1", code: "SEBCODE1" }));
    const body = await response.json();

    expect(response.status).toBe(400);
    expect(body.error).toContain("tidak berlaku untuk ujian ini");
    expect(mockState.updates).toHaveLength(0);
    expect(mockState.upserts).toHaveLength(0);
    expect(mockState.filters).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ table: "seb_quit_codes", column: "exam_id", value: "exam-a" }),
      ])
    );
  });

  it("memakai kode yang sama untuk beberapa peserta di ujian yang sama", async () => {
    const first = await POST(makeRequest({ sessionId: "session-1", code: "sebcode1" }));
    expect(first.status).toBe(200);

    mockState.sessionResult = {
      data: {
        id: "session-2",
        exam_id: "exam-a",
        status: "time_expired",
        waktu_selesai_pengerjaan: null,
      },
      error: null,
    };

    const second = await POST(makeRequest({ sessionId: "session-2", code: "SEBCODE1" }));
    expect(second.status).toBe(200);

    expect(mockState.updates).toHaveLength(2);
    expect(mockState.upserts).toHaveLength(2);
    expect(mockState.upserts.map((entry) => entry.payload.session_id)).toEqual([
      "session-1",
      "session-2",
    ]);
    expect(mockState.updates.some((entry) => entry.table === "seb_quit_codes")).toBe(false);
  });

  it("menolak sesi yang belum selesai", async () => {
    mockState.sessionResult = {
      data: {
        id: "session-1",
        exam_id: "exam-a",
        status: "in_progress",
        waktu_selesai_pengerjaan: null,
      },
      error: null,
    };

    const response = await POST(makeRequest({ sessionId: "session-1", code: "SEBCODE1" }));
    const body = await response.json();

    expect(response.status).toBe(400);
    expect(body.error).toContain("setelah ujian selesai");
    expect(mockSupabase.from).not.toHaveBeenCalledWith("seb_quit_code_usages");
  });
});
