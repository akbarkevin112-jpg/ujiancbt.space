import { describe, it, expect, vi, beforeEach } from "vitest";

// Klien Supabase tiruan: rantai query dicatat, hasil ditentukan per tabel.
type Row = Record<string, unknown>;
const calls: { table: string; op: string; select?: string; payload?: unknown }[] = [];
let db: { session: Row | null; question: Row | null } = { session: null, question: null };

function builder(table: string) {
  const state: { op: string; select?: string; payload?: unknown } = { op: "select" };
  const b: Record<string, unknown> = {
    select(cols: string) {
      state.select = cols;
      return b;
    },
    eq: () => b,
    in: () => b,
    delete() {
      state.op = "delete";
      return b;
    },
    upsert(payload: unknown) {
      state.op = "upsert";
      state.payload = payload;
      calls.push({ table, ...state });
      return Promise.resolve({ error: null });
    },
    single() {
      calls.push({ table, ...state });
      if (table === "student_sessions") return Promise.resolve({ data: db.session, error: null });
      if (table === "questions") return Promise.resolve({ data: db.question, error: null });
      return Promise.resolve({ data: null, error: { message: "tabel tak terduga: " + table } });
    },
    then(resolve: (v: unknown) => void) {
      calls.push({ table, ...state });
      resolve({ data: null, error: null });
    },
  };
  return b;
}

vi.mock("@/lib/supabase/server", () => ({ createServiceClient: () => ({ from: (t: string) => builder(t) }) }));
vi.mock("@/lib/security/audit-log", () => ({ recordAuditEvent: vi.fn() }));
vi.mock("@/lib/services/school-logo-service", () => ({ loadSchoolLogo: vi.fn() }));
vi.mock("@/lib/services/retake-service", () => ({ finalizeRetake: vi.fn(), loadRetakeExamSettings: vi.fn() }));

import { saveAnswer } from "@/app/(student)/exam/[sessionId]/actions";

const future = new Date(Date.now() + 3600_000).toISOString();
const past = new Date(Date.now() - 24 * 3600_000).toISOString();

function setup(opts: { jenis?: string; waktuSelesai?: string; status?: string } = {}) {
  db = {
    session: { id: "s1", exam_id: "e1", status: opts.status ?? "in_progress", exams: { waktu_selesai: opts.waktuSelesai ?? future } },
    question: {
      id: "q1",
      bobot: 4,
      jenis_soal: opts.jenis ?? "pilihan_ganda",
      options: [
        { id: "a", is_correct: true, teks_pilihan: "Bandung" },
        { id: "b", is_correct: false, teks_pilihan: "Bogor" },
        { id: "c", is_correct: true, teks_pilihan: "Cimahi" },
      ],
    },
  };
}

const upserted = () => calls.find((c) => c.op === "upsert")?.payload as Row | undefined;

beforeEach(() => {
  calls.length = 0;
});

describe("saveAnswer — hemat request (3 panggilan) & tetap benar", () => {
  it("PG benar: 3 request (sesi+ujian, soal+opsi, upsert) dan nilai penuh", async () => {
    setup();
    expect(await saveAnswer("s1", "q1", { type: "pilihan_ganda", option_id: "a" })).toEqual({});
    expect(calls.map((c) => `${c.table}:${c.op}`)).toEqual([
      "student_sessions:select",
      "questions:select",
      "student_answers:upsert",
    ]);
    expect(calls[0].select).toContain("exams(waktu_selesai)");
    expect(calls[1].select).toContain("options(");
    expect(upserted()).toMatchObject({ option_id: "a", nilai_diperoleh: 4 });
  });

  it("PG salah → nilai 0", async () => {
    setup();
    await saveAnswer("s1", "q1", { type: "pilihan_ganda", option_id: "b" });
    expect(upserted()).toMatchObject({ option_id: "b", nilai_diperoleh: 0 });
  });

  it("opsi bukan milik soal ditolak, tidak ada upsert", async () => {
    setup();
    expect(await saveAnswer("s1", "q1", { type: "pilihan_ganda", option_id: "zzz" })).toEqual({
      error: "Pilihan jawaban tidak valid untuk soal ini",
    });
    expect(upserted()).toBeUndefined();
  });

  it("PG kompleks: id asing / duplikat ditolak, pilihan sah dinilai parsial", async () => {
    setup({ jenis: "ganda_kompleks" });
    expect((await saveAnswer("s1", "q1", { type: "ganda_kompleks", jawaban_json: ["a", "x"] })).error).toBeTruthy();
    expect((await saveAnswer("s1", "q1", { type: "ganda_kompleks", jawaban_json: ["a", "a"] })).error).toBeTruthy();
    calls.length = 0;
    expect(await saveAnswer("s1", "q1", { type: "ganda_kompleks", jawaban_json: ["a"] })).toEqual({});
    expect(upserted()).toMatchObject({ jawaban_json: ["a"], nilai_diperoleh: 2 });
  });

  it("waktu ujian habis → ditolak", async () => {
    setup({ waktuSelesai: past });
    expect(await saveAnswer("s1", "q1", { type: "pilihan_ganda", option_id: "a" })).toEqual({
      error: "Waktu ujian telah berakhir",
    });
  });

  it("sesi sudah dikumpulkan → ditolak", async () => {
    setup({ status: "submitted" });
    expect(await saveAnswer("s1", "q1", { type: "pilihan_ganda", option_id: "a" })).toEqual({
      error: "Sesi sudah tidak aktif",
    });
  });
});
