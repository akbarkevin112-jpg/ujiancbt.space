import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  countPendingRows,
  pendingGradingHref,
  summarizePendingGrading,
  toPendingGradingCounts,
} from "@/lib/pending-grading";

vi.mock("server-only", () => ({}));

const EXAMS = [
  { id: "e1", mapel: "Sejarah" },
  { id: "e2", mapel: "Biologi" },
  { id: "e3", mapel: "Kimia" },
];

describe("toPendingGradingCounts / countPendingRows", () => {
  it("baris RPC → peta; baris rusak & nol dibuang", () => {
    expect(
      toPendingGradingCounts([
        { exam_id: "e1", pending: 3 },
        { exam_id: "e2", pending: "2" },
        { exam_id: "e3", pending: 0 },
        { exam_id: 5, pending: 1 },
        null,
      ])
    ).toEqual({ e1: 3, e2: 2 });
    expect(toPendingGradingCounts(null)).toEqual({});
  });

  it("cara lama: hitung baris sesi per ujian", () => {
    expect(countPendingRows([{ exam_id: "e1" }, { exam_id: "e1" }, { exam_id: "e2" }, {}])).toEqual({ e1: 2, e2: 1 });
  });
});

describe("summarizePendingGrading + pendingGradingHref", () => {
  it("satu ujian → tautan langsung ke Koreksi Essay", () => {
    const s = summarizePendingGrading({ e2: 4 }, EXAMS);
    expect(s).toEqual({ students: 4, exams: 1, single: { id: "e2", mapel: "Biologi", students: 4 } });
    expect(pendingGradingHref("/teacher/exams", s)).toBe("/teacher/exams/e2/grade");
  });

  it("beberapa ujian → Daftar Ujian tersaring", () => {
    const s = summarizePendingGrading({ e1: 2, e3: 5 }, EXAMS);
    expect(s).toMatchObject({ students: 7, exams: 2, single: null });
    expect(pendingGradingHref("/admin/exams", s)).toBe("/admin/exams?koreksi=1");
  });

  it("id ujian di luar daftar milik user tidak ikut dihitung", () => {
    expect(summarizePendingGrading({ asing: 9 }, EXAMS)).toEqual({ students: 0, exams: 0, single: null });
  });
});

// Impor modul pertama kali bisa lambat (folder OneDrive) → batas waktu lebih longgar.
describe("loadPendingGradingCounts", { timeout: 30_000 }, () => {
  interface Fake {
    rpc: { data: unknown; error: { code?: string; message?: string } | null };
    rows: unknown[];
    rpcCalls: number;
    rowCalls: number;
    filters: Array<[string, unknown]>;
  }
  const fake: Fake = { rpc: { data: [], error: null }, rows: [], rpcCalls: 0, rowCalls: 0, filters: [] };

  function client() {
    const chain = {
      select: () => chain,
      in: (col: string, v: unknown) => (fake.filters.push([col, v]), chain),
      is: (col: string, v: unknown) => (fake.filters.push([col, v]), chain),
      limit: async () => {
        fake.rowCalls += 1;
        return { data: fake.rows, error: null };
      },
    };
    return {
      rpc: async () => {
        fake.rpcCalls += 1;
        return fake.rpc;
      },
      from: () => chain,
    } as never;
  }

  async function load() {
    vi.resetModules();
    return (await import("@/lib/services/pending-grading")).loadPendingGradingCounts;
  }

  beforeEach(() => {
    fake.rpc = { data: [], error: null };
    fake.rows = [];
    fake.rpcCalls = 0;
    fake.rowCalls = 0;
    fake.filters = [];
  });

  it("tanpa ujian → tidak menyentuh database", async () => {
    const loadPending = await load();
    expect(await loadPending(client(), [])).toEqual({});
    expect(fake.rpcCalls + fake.rowCalls).toBe(0);
  });

  it("memakai fungsi SQL bila sudah ada", async () => {
    const loadPending = await load();
    fake.rpc = { data: [{ exam_id: "e1", pending: 2 }], error: null };
    expect(await loadPending(client(), ["e1", "e1", "e2"])).toEqual({ e1: 2 });
    expect(fake.rowCalls).toBe(0);
  });

  it("migration belum dijalankan → cara lama, lalu berhenti mencoba RPC sementara", async () => {
    const loadPending = await load();
    fake.rpc = { data: null, error: { code: "PGRST202", message: "Could not find the function" } };
    fake.rows = [{ exam_id: "e1" }, { exam_id: "e2" }, { exam_id: "e1" }];

    expect(await loadPending(client(), ["e1", "e2"])).toEqual({ e1: 2, e2: 1 });
    expect(await loadPending(client(), ["e1", "e2"])).toEqual({ e1: 2, e2: 1 });
    expect(fake.rpcCalls).toBe(1);
    expect(fake.rowCalls).toBe(2);
    expect(fake.filters).toContainEqual(["score", null]);
    expect(fake.filters).toContainEqual(["status", ["submitted", "time_expired", "exit_verified"]]);
  });
});
