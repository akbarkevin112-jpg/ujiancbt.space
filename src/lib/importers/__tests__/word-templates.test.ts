import { describe, it, expect, vi } from "vitest";
import fs from "node:fs";
import path from "node:path";

// Template tidak berisi gambar; upload tetap di-mock supaya tes tidak pernah menyentuh Storage.
vi.mock("../upload-image", () => ({ uploadImportImage: vi.fn(async () => null) }));

import { parseDocxBuffer } from "../docx-importer";

/**
 * Template Word yang diunduh guru (public/templates, dibuat oleh scripts/build-word-templates.mjs)
 * harus selalu terbaca importer dengan jenis, kunci, dan jawaban yang benar.
 */
const DIR = path.join(process.cwd(), "public", "templates");
const load = async (file: string) => {
  const res = await parseDocxBuffer(fs.readFileSync(path.join(DIR, file)));
  if (res.error || !res.data) throw new Error(res.error ?? "tanpa data");
  return res.data;
};

describe("template Word Import Soal", () => {
  it("template lengkap: satu contoh tiap jenis, petunjuk di header tidak ikut jadi soal", async () => {
    const qs = await load("template-soal-lengkap.docx");
    expect(qs.map((q) => q.jenis)).toEqual(["pilihan_ganda", "pilihan_ganda", "ganda_kompleks", "benar_salah", "isian_singkat", "menjodohkan", "essay"]);
    expect(qs[0].teks_soal).toBe("Proses perubahan wujud zat dari cair menjadi gas disebut ....");
    expect(qs.some((q) => /ujiancbt\.space|Hapus contoh/.test(q.teks_soal))).toBe(false);
  });

  it("pilihan ganda: kunci, bobot, dan soal dialog dengan nomor di depan teks", async () => {
    const qs = await load("template-pilihan-ganda.docx");
    expect(qs).toHaveLength(3);
    expect(qs.map((q) => q.kunci)).toEqual(["C", "B", "B"]);
    expect(qs[1].bobot).toBe(2);
    const dialog = qs[2];
    expect(dialog.teks_soal.split("\n")).toEqual([
      "Rina: Good morning, Doni. You look sleepy.",
      "Doni: I stayed up late last night to finish my homework.",
      "Rina: You should go to bed earlier tonight.",
      "Doni: You are right. I will try.",
      "What does Rina suggest Doni do?",
    ]);
    expect(dialog.options).toHaveLength(5);
  });

  it("PG kompleks: lebih dari satu kunci", async () => {
    const qs = await load("template-pg-kompleks.docx");
    expect(qs.map((q) => q.jenis)).toEqual(["ganda_kompleks", "ganda_kompleks", "ganda_kompleks"]);
    expect(qs.map((q) => q.kunci_list)).toEqual([["A", "B", "C"], ["A", "C", "E"], ["A", "C"]]);
    expect(qs.every((q) => q.options.length === 5)).toBe(true);
  });

  it("benar/salah", async () => {
    const qs = await load("template-benar-salah.docx");
    expect(qs.map((q) => q.jenis)).toEqual(["benar_salah", "benar_salah"]);
    expect(qs.map((q) => q.options.find((o) => o.is_correct)?.teks)).toEqual(["Benar", "Salah"]);
  });

  it("isian singkat: jawaban alternatif dipisah |", async () => {
    const qs = await load("template-isian-singkat.docx");
    expect(qs.map((q) => q.jenis)).toEqual(["isian_singkat", "isian_singkat"]);
    expect(qs.map((q) => q.jawaban)).toEqual([["Bandung", "Kota Bandung"], ["96"]]);
  });

  it("menjodohkan: pasangan kiri = kanan", async () => {
    const [q] = await load("template-menjodohkan.docx");
    expect(q.jenis).toBe("menjodohkan");
    expect(q.options.map((o) => [o.teks, o.pasangan])).toEqual([
      ["Jawa Barat", "Bandung"],
      ["Jawa Tengah", "Semarang"],
      ["Jawa Timur", "Surabaya"],
      ["Bali", "Denpasar"],
    ]);
  });

  it("essay: tanpa opsi, bobot opsional", async () => {
    const qs = await load("template-essay.docx");
    expect(qs.map((q) => q.jenis)).toEqual(["essay", "essay"]);
    expect(qs.every((q) => q.options.length === 0)).toBe(true);
    expect(qs[0].bobot).toBe(10);
  });
});
