import { describe, it, expect, vi, beforeEach } from "vitest";
import { parseTextToQuestions } from "@/lib/importers/base-text-importer";

interface QInsert { exam_id: string; order_num: number; teks_soal: string; bobot: number; jenis_soal: string; gambar: string | null }
interface OInsert { question_id: string; teks_pilihan: string; gambar: string | null; is_correct: boolean }

interface ExistingRow { id: string; order_num: number; teks_soal: string; jenis_soal: string; options: { teks_pilihan: string; is_correct: boolean }[] }

// Tangkap payload insert ke DB + konfigurasi soal eksisting (untuk uji dedup).
const captured: { questions: QInsert[]; options: OInsert[]; deletedQuestionIds: string[] } = {
  questions: [], options: [], deletedQuestionIds: [],
};
let existingRows: ExistingRow[] = [];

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
          // Baca soal eksisting (deteksi duplikat/nomor bentrok).
          select: () => ({ eq: () => Promise.resolve({ data: existingRows, error: null }) }),
          insert: (payload: QInsert[]) => {
            captured.questions = payload;
            return { select: () => Promise.resolve({ data: payload.map((p, i) => ({ id: `new${i + 1}`, order_num: p.order_num })), error: null }) };
          },
          delete: () => ({ in: (_col: string, ids: string[]) => { captured.deletedQuestionIds = ids; return Promise.resolve({ error: null }); } }),
        };
      }
      if (table === "options") {
        return {
          insert: (payload: OInsert[]) => { captured.options = payload; return Promise.resolve({ error: null }); },
          delete: () => ({ in: () => Promise.resolve({ error: null }) }),
        };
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
    captured.deletedQuestionIds = [];
    existingRows = [];
  });

  it("menyimpan jenis_soal & opsi per jenis dengan benar", async () => {
    const parsed = parseTextToQuestions(MIXED, "docx");
    const res = await importQuestionsFinal("e1", parsed);
    expect(res.success).toBe(true);
    expect(res.added).toBe(5);
    expect(res.replaced).toBe(0);
    expect(res.skipped).toBe(0);

    // jenis_soal tiap soal
    expect(captured.questions.map((q) => q.jenis_soal)).toEqual([
      "pilihan_ganda", "ganda_kompleks", "essay", "isian_singkat", "menjodohkan",
    ]);

    const optsFor = (qid: string) => captured.options.filter((o) => o.question_id === qid);

    // PG (new1): 2 opsi, 1 benar
    expect(optsFor("new1")).toHaveLength(2);
    expect(optsFor("new1").filter((o) => o.is_correct)).toHaveLength(1);

    // GK (new2): 3 opsi, 2 benar (A & C)
    expect(optsFor("new2")).toHaveLength(3);
    expect(optsFor("new2").filter((o) => o.is_correct)).toHaveLength(2);

    // Essay (new3): tanpa opsi
    expect(optsFor("new3")).toHaveLength(0);

    // Isian (new4): 2 alternatif, semua is_correct
    expect(optsFor("new4")).toHaveLength(2);
    expect(optsFor("new4").every((o) => o.is_correct)).toBe(true);

    // Menjodohkan (new5): teks_pilihan pakai pemisah |||
    const pairs = optsFor("new5");
    expect(pairs).toHaveLength(2);
    expect(pairs.every((o) => o.teks_pilihan.includes("|||"))).toBe(true);
    expect(pairs[0].teks_pilihan).toBe("Indonesia|||Jakarta");
  });
});

describe("importQuestionsFinal — dedup & replace saat impor ulang", () => {
  beforeEach(() => {
    captured.questions = [];
    captured.options = [];
    captured.deletedQuestionIds = [];
    existingRows = [];
  });

  const TWO = `1. Ibukota Indonesia?
A. Jakarta
B. Bandung
Kunci: A

2. Ibukota Jepang?
A. Tokyo
B. Osaka
Kunci: A`;

  it("soal isi 100% identik dilewati (tak digandakan)", async () => {
    const parsed = parseTextToQuestions(TWO, "docx");
    // Soal 1 sudah ada PERSIS (teks + opsi + kunci sama).
    existingRows = [
      { id: "old1", order_num: 1, teks_soal: "Ibukota Indonesia?", jenis_soal: "pilihan_ganda",
        options: [{ teks_pilihan: "Jakarta", is_correct: true }, { teks_pilihan: "Bandung", is_correct: false }] },
    ];
    const res = await importQuestionsFinal("e1", parsed);
    expect(res.success).toBe(true);
    expect(res.skipped).toBe(1); // soal 1 dilewati
    expect(res.added).toBe(1);   // soal 2 ditambah
    expect(res.replaced).toBe(0);
    expect(captured.deletedQuestionIds).toHaveLength(0); // tak ada yang dihapus
    expect(captured.questions.map((q) => q.order_num)).toEqual([2]); // hanya soal 2 di-insert
  });

  it("nomor sama tapi isi beda → soal lama diganti", async () => {
    const parsed = parseTextToQuestions(TWO, "docx");
    // Soal nomor 1 ada, tapi isinya BEDA → harus diganti.
    existingRows = [
      { id: "old1", order_num: 1, teks_soal: "Soal lama yang berbeda?", jenis_soal: "pilihan_ganda",
        options: [{ teks_pilihan: "X", is_correct: true }, { teks_pilihan: "Y", is_correct: false }] },
    ];
    const res = await importQuestionsFinal("e1", parsed);
    expect(res.success).toBe(true);
    expect(res.skipped).toBe(0);
    expect(res.replaced).toBe(1); // soal 1 lama diganti
    expect(res.added).toBe(1);    // soal 2 baru
    expect(captured.deletedQuestionIds).toEqual(["old1"]); // soal lama dihapus
    expect(captured.questions.map((q) => q.order_num).sort()).toEqual([1, 2]);
  });
});
