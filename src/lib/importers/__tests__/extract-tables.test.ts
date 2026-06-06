import { describe, it, expect } from "vitest";
import {
  extractTablesToMarkers,
  reinsertTables,
  reinsertTablesIntoQuestions,
  parseAnswerKeyTable,
  applyAnswerKeyFromTables,
} from "../extract-tables";

describe("extractTablesToMarkers", () => {
  it("ganti tabel jadi penanda & beri class cbt-table", () => {
    const html = "<p>Soal 1</p><table><tr><td>a</td><td>b</td></tr></table><p>lanjut</p>";
    const { html: out, tables } = extractTablesToMarkers(html);
    expect(out).toContain("[[TBL:0]]");
    expect(out).not.toContain("<table");
    expect(tables).toHaveLength(1);
    expect(tables[0]).toContain('<table class="cbt-table">');
    expect(tables[0]).toContain("<td>a</td>");
  });

  it("dua tabel terurut indeks", () => {
    const html = "<table><tr><td>1</td></tr></table>X<table><tr><td>2</td></tr></table>";
    const { html: out, tables } = extractTablesToMarkers(html);
    expect(out).toContain("[[TBL:0]]");
    expect(out).toContain("[[TBL:1]]");
    expect(tables[0]).toContain("<td>1</td>");
    expect(tables[1]).toContain("<td>2</td>");
  });

  it("tanpa tabel: tak berubah", () => {
    const { html: out, tables } = extractTablesToMarkers("<p>halo</p>");
    expect(out).toBe("<p>halo</p>");
    expect(tables).toHaveLength(0);
  });
});

describe("reinsertTables", () => {
  it("swap penanda jadi HTML tabel", () => {
    const tables = ['<table class="cbt-table"><tr><td>x</td></tr></table>'];
    const teks = "Perhatikan tabel:\n[[TBL:0]]\nJawab.";
    const out = reinsertTables(teks, tables);
    expect(out).toContain('<table class="cbt-table">');
    expect(out).not.toContain("[[TBL:");
  });

  it("penanda tak dikenal dibuang", () => {
    expect(reinsertTables("[[TBL:5]]", ["<table></table>"])).toBe("");
  });

  it("reinsert ke teks_soal & opsi", () => {
    const tables = ["<table>T</table>"];
    const qs = [
      { teks_soal: "ada [[TBL:0]] di sini", options: [{ teks: "opsi [[TBL:0]]" }] },
    ];
    reinsertTablesIntoQuestions(qs, tables);
    expect(qs[0].teks_soal).toBe("ada <table>T</table> di sini");
    expect(qs[0].options[0].teks).toBe("opsi <table>T</table>");
  });
});

describe("parseAnswerKeyTable", () => {
  it("parse tabel kunci multi-kolom (No | Jawaban berulang)", () => {
    const html =
      "<table><tr><th>No</th><th>Jawaban</th><th>No</th><th>Jawaban</th></tr>" +
      "<tr><td>1</td><td>D</td><td>11</td><td>A</td></tr>" +
      "<tr><td>2</td><td>a</td><td>12</td><td>B</td></tr></table>";
    expect(parseAnswerKeyTable(html)).toEqual({ 1: "D", 11: "A", 2: "A", 12: "B" });
  });

  it("tabel stimulus (angka diikuti kalimat) bukan kunci", () => {
    const html = "<table><tr><td>1</td><td>Kalimat panjang</td></tr></table>";
    expect(Object.keys(parseAnswerKeyTable(html))).toHaveLength(0);
  });
});

describe("applyAnswerKeyFromTables", () => {
  it("isi kunci soal yg kosong, hormati kunci lama, kosongkan tabel kunci", () => {
    const keyTable =
      "<table>" +
      Array.from({ length: 5 }, (_, i) => `<tr><td>${i + 1}</td><td>${"ABCDE"[i]}</td></tr>`).join("") +
      "</table>";
    const tables = [keyTable];
    type Q = { nomor: number | null; kunci: string | null; options: { key: string; is_correct?: boolean }[] };
    const qs: Q[] = [
      { nomor: 1, kunci: null, options: [{ key: "A" }, { key: "B" }, { key: "C" }, { key: "D" }, { key: "E" }] },
      { nomor: 2, kunci: null, options: [{ key: "A" }, { key: "B" }] },
      { nomor: 3, kunci: "E", options: [{ key: "A" }, { key: "C" }, { key: "E" }] }, // sudah ada kunci
    ];
    const applied = applyAnswerKeyFromTables(qs, tables);
    expect(applied).toBe(2);
    expect(qs[0].kunci).toBe("A");
    expect(qs[0].options.find((o) => o.key === "A")?.is_correct).toBe(true);
    expect(qs[1].kunci).toBe("B");
    expect(qs[2].kunci).toBe("E"); // tidak ditimpa
    expect(tables[0]).toBe(""); // tabel kunci tak jadi konten
  });

  it("tabel non-kunci diabaikan & tetap utuh", () => {
    const tables = ["<table><tr><td>1</td><td>teks</td></tr></table>"];
    const qs = [{ nomor: 1, kunci: null, options: [{ key: "A" }] }];
    expect(applyAnswerKeyFromTables(qs, tables)).toBe(0);
    expect(tables[0]).not.toBe(""); // tetap untuk disisipkan sebagai konten
  });
});
