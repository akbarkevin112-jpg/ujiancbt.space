import { describe, it, expect, vi, beforeEach } from "vitest";
import { parseTextToQuestions } from "@/lib/importers/base-text-importer";

interface QInsert { exam_id: string; order_num: number; teks_soal: string; bobot: number; jenis_soal: string; gambar: string | null }
interface OInsert { question_id: string; teks_pilihan: string; gambar: string | null; is_correct: boolean }

// Tangkap payload insert ke DB.
const captured: { questions: QInsert[]; options: OInsert[] } = { questions: [], options: [] };

vi.mock("@/lib/supabase/server", () => ({
  createClient: vi.fn(() => ({
    from: (table: string) => {
      if (table === "exams") {
        return {
          select: () => ({ eq: () => ({ single: () => Promise.resolve({ data: { id: "e1", tipe_ujian: "internal", created_by: "admin1" }, error: null }) }) }),
        };
      }
      if (table === "questions") {
        return {
          insert: (payload: QInsert[]) => {
            captured.questions = payload;
            return { select: () => Promise.resolve({ data: payload.map((p, i) => ({ id: `q${i + 1}`, order_num: p.order_num })), error: null }) };
          },
          delete: () => ({ in: () => Promise.resolve({ error: null }) }),
        };
      }
      if (table === "options") {
        return { insert: (payload: OInsert[]) => { captured.options = payload; return Promise.resolve({ error: null }); } };
      }
      return {};
    },
  })),
}));

vi.mock("@/lib/auth", () => ({
  getActiveUser: vi.fn(() => ({ user: { id: "admin1" }, profile: { role: "admin" } })),
}));

vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));

import { importQuestionsFinal } from "@/app/actions/import";

const MIXED = `1. Ibukota Indonesia?
A. Jakarta
B. Bandung
Kunci: A

2. Pilih bilangan genap.
A. 2
B. 3
C. 4
Kunci: A, C

3. Jelaskan fotosintesis.
Tipe: essay

4. Ibukota Jabar ___
Jawaban: Bandung | Kota Bandung

5. Jodohkan negara & ibukota.
Pasangan:
Indonesia = Jakarta
Jepang = Tokyo`;

describe("importQuestionsFinal — multi jenis", () => {
  beforeEach(() => {
    captured.questions = [];
    captured.options = [];
  });

  it("menyimpan jenis_soal & opsi per jenis dengan benar", async () => {
    const parsed = parseTextToQuestions(MIXED, "docx");
    const res = await importQuestionsFinal("e1", parsed);
    expect(res.success).toBe(true);

    // jenis_soal tiap soal
    expect(captured.questions.map((q) => q.jenis_soal)).toEqual([
      "pilihan_ganda", "ganda_kompleks", "essay", "isian_singkat", "menjodohkan",
    ]);

    const optsFor = (qid: string) => captured.options.filter((o) => o.question_id === qid);

    // PG (q1): 2 opsi, 1 benar
    expect(optsFor("q1")).toHaveLength(2);
    expect(optsFor("q1").filter((o) => o.is_correct)).toHaveLength(1);

    // GK (q2): 3 opsi, 2 benar (A & C)
    expect(optsFor("q2")).toHaveLength(3);
    expect(optsFor("q2").filter((o) => o.is_correct)).toHaveLength(2);

    // Essay (q3): tanpa opsi
    expect(optsFor("q3")).toHaveLength(0);

    // Isian (q4): 2 alternatif, semua is_correct
    expect(optsFor("q4")).toHaveLength(2);
    expect(optsFor("q4").every((o) => o.is_correct)).toBe(true);

    // Menjodohkan (q5): teks_pilihan pakai pemisah |||
    const pairs = optsFor("q5");
    expect(pairs).toHaveLength(2);
    expect(pairs.every((o) => o.teks_pilihan.includes("|||"))).toBe(true);
    expect(pairs[0].teks_pilihan).toBe("Indonesia|||Jakarta");
  });
});
