import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

/**
 * Gerbang proxy: perangkat yang sesinya sudah dicabut (batas 5 perangkat admin,
 * tombol "Keluarkan", ganti kata sandi) harus langsung keluar ke /login —
 * dan cookie dibersihkan agar /login tidak memantul balik ke dasbor.
 */

interface FakeState {
  gate: { data: unknown; error: { code?: string; message?: string } | null };
  profile: { role: string; status: string } | null;
  rpcCalls: number;
  profileCalls: number;
}

const state: FakeState = {
  gate: { data: null, error: null },
  profile: null,
  rpcCalls: 0,
  profileCalls: 0,
};

vi.mock("@supabase/ssr", () => ({
  createServerClient: () => ({
    auth: {
      getClaims: async () => ({
        data: { claims: { sub: "user-1", email: "admin@sekolah.sch.id", session_id: "sess-1" } },
        error: null,
      }),
      getUser: async () => ({ data: { user: null } }),
    },
    rpc: () => ({
      maybeSingle: async () => {
        state.rpcCalls += 1;
        return state.gate;
      },
    }),
    from: () => ({
      select: () => ({
        eq: () => ({
          single: async () => {
            state.profileCalls += 1;
            return { data: state.profile, error: null };
          },
        }),
      }),
    }),
  }),
}));

async function loadProxy() {
  vi.resetModules();
  return (await import("@/lib/supabase/middleware")).updateSession;
}

function req(path: string) {
  return new NextRequest(`https://ujiancbt.space${path}`, {
    headers: { cookie: "sb-abc-auth-token.0=bagian1; sb-abc-auth-token.1=bagian2; tema=gelap" },
  });
}

function clearedCookies(res: Response) {
  return res.headers
    .getSetCookie()
    .filter((c) => /Max-Age=0/i.test(c))
    .map((c) => c.split("=")[0]);
}

beforeEach(() => {
  state.gate = { data: null, error: null };
  state.profile = null;
  state.rpcCalls = 0;
  state.profileCalls = 0;
});

describe("proxy — sesi yang sudah dicabut", () => {
  it("halaman dasbor → /login?sesi=berakhir + cookie sesi dihapus", async () => {
    const updateSession = await loadProxy();
    state.gate = { data: { role: "admin", status: "active", session_alive: false }, error: null };

    const res = await updateSession(req("/admin/exams"));

    expect(res.status).toBe(307);
    const loc = new URL(res.headers.get("location")!);
    expect(loc.pathname).toBe("/login");
    expect(loc.searchParams.get("sesi")).toBe("berakhir");
    expect(clearedCookies(res).sort()).toEqual(["sb-abc-auth-token.0", "sb-abc-auth-token.1"]);
    expect(state.profileCalls).toBe(0);
  });

  it("halaman /login dengan sesi dicabut → tetap di /login (tidak memantul)", async () => {
    const updateSession = await loadProxy();
    state.gate = { data: { role: "admin", status: "active", session_alive: false }, error: null };

    const res = await updateSession(req("/login"));

    expect(res.headers.get("location")).toBeNull();
    expect(clearedCookies(res)).toContain("sb-abc-auth-token.0");
  });

  it("sesi masih berlaku → lanjut seperti biasa, tanpa query profiles tambahan", async () => {
    const updateSession = await loadProxy();
    state.gate = { data: { role: "admin", status: "active", session_alive: true }, error: null };

    const res = await updateSession(req("/admin"));

    expect(res.headers.get("location")).toBeNull();
    expect(state.rpcCalls).toBe(1);
    expect(state.profileCalls).toBe(0);
  });

  it("aturan role tetap: guru membuka /admin → /unauthorized", async () => {
    const updateSession = await loadProxy();
    state.gate = { data: { role: "teacher", status: "active", session_alive: true }, error: null };

    const res = await updateSession(req("/admin"));

    expect(new URL(res.headers.get("location")!).pathname).toBe("/unauthorized");
  });
});

describe("proxy — migration belum dijalankan", () => {
  it("fungsi gerbang belum ada → pakai query profiles lama, lalu berhenti mencoba sementara", async () => {
    const updateSession = await loadProxy();
    state.gate = { data: null, error: { code: "PGRST202", message: "Could not find the function" } };
    state.profile = { role: "admin", status: "active" };

    const first = await updateSession(req("/admin"));
    const second = await updateSession(req("/admin/exams"));

    expect(first.headers.get("location")).toBeNull();
    expect(second.headers.get("location")).toBeNull();
    expect(state.rpcCalls).toBe(1);
    expect(state.profileCalls).toBe(2);
  });

  it("galat lain pada gerbang → cara lama (tidak mengeluarkan pengguna)", async () => {
    const updateSession = await loadProxy();
    state.gate = { data: null, error: { code: "500", message: "timeout" } };
    state.profile = { role: "admin", status: "active" };
    const spy = vi.spyOn(console, "error").mockImplementation(() => undefined);

    const res = await updateSession(req("/admin"));

    expect(res.headers.get("location")).toBeNull();
    expect(state.profileCalls).toBe(1);
    spy.mockRestore();
  });
});
