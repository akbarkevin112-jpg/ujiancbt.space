import { describe, it, expect } from "vitest";
import {
  extractTablesToMarkers,
  reinsertTables,
  reinsertTablesIntoQuestions,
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
