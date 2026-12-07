import { describe, it, expect, vi, beforeEach } from "vitest";

// Klien Supabase tiruan: rantai query dicatat, hasil ditentukan per tabel.
type Row = Record<string, unknown>;
const calls: { table: string; op: string; select?: string; payload?: unknown }[] = [];
let db: { session: Row | null; question: Row | null; noDurasiColumn?: boolean } = { session: null, question: null };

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
      if (table === "student_sessions") {
        // Simulasi migration_durasi_per_siswa.sql belum dijalankan.
        if (db.noDurasiColumn && state.select?.includes("durasi_per_siswa")) {
          return Promise.resolve({ data: null, error: { code: "42703", message: "column exams_1.durasi_per_siswa does not exist" } });
        }
        return Promise.resolve({ data: db.session, error: null });
      }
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

function setup(
  opts: {
    jenis?: string;
    waktuSelesai?: string;
    status?: string;
    durasiPerSiswa?: number | null;
    mulaiPengerjaan?: string;
    noDurasiColumn?: boolean;
  } = {}
) {
  db = {
    noDurasiColumn: opts.noDurasiColumn,
    session: {
      id: "s1",
      exam_id: "e1",
      status: opts.status ?? "in_progress",
      waktu_login: opts.mulaiPengerjaan ?? past,
      waktu_mulai_pengerjaan: opts.mulaiPengerjaan ?? null,
      exams: {
        waktu_mulai: past,
        waktu_selesai: opts.waktuSelesai ?? future,
        durasi_per_siswa: opts.durasiPerSiswa ?? null,
      },
    },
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
    expect(calls[0].select).toContain("exams(waktu_mulai, waktu_selesai, durasi_per_siswa)");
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

  it("durasi per siswa: lewat jam selesai tapi masih dalam waktu siswa → diterima", async () => {
    // Jendela mulai sudah tutup 10 menit lalu; siswa mulai 20 menit lalu, durasi 60.
    setup({
      waktuSelesai: new Date(Date.now() - 10 * 60_000).toISOString(),
      durasiPerSiswa: 60,
      mulaiPengerjaan: new Date(Date.now() - 20 * 60_000).toISOString(),
    });
    expect(await saveAnswer("s1", "q1", { type: "pilihan_ganda", option_id: "a" })).toEqual({});
  });

  it("durasi per siswa: waktu siswa sendiri habis → ditolak", async () => {
    setup({
      waktuSelesai: future,
      durasiPerSiswa: 30,
      mulaiPengerjaan: new Date(Date.now() - 40 * 60_000).toISOString(),
    });
    expect(await saveAnswer("s1", "q1", { type: "pilihan_ganda", option_id: "a" })).toEqual({
      error: "Waktu ujian telah berakhir",
    });
  });

  it("kolom durasi_per_siswa belum dimigrasi → jatuh ke query lama, tetap tersimpan", async () => {
    setup({ noDurasiColumn: true });
    expect(await saveAnswer("s1", "q1", { type: "pilihan_ganda", option_id: "a" })).toEqual({});
    expect(calls.filter((c) => c.table === "student_sessions").map((c) => c.select)).toEqual([
      "*, exams(waktu_mulai, waktu_selesai, durasi_per_siswa)",
      "*, exams(waktu_mulai, waktu_selesai)",
    ]);
  });

  it("sesi sudah dikumpulkan → ditolak", async () => {
    setup({ status: "submitted" });
    expect(await saveAnswer("s1", "q1", { type: "pilihan_ganda", option_id: "a" })).toEqual({
      error: "Sesi sudah tidak aktif",
    });
  });
});
