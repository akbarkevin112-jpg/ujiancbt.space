import { describe, it, expect } from "vitest";
import { htmlToTextWithMarkers } from "../html-to-text";

describe("htmlToTextWithMarkers", () => {
  it("paragraf jadi baris terpisah", () => {
    const out = htmlToTextWithMarkers("<p>1. Soal</p><p>A. Jakarta</p><p>Kunci: A</p>");
    expect(out).toBe("1. Soal\nA. Jakarta\nKunci: A");
  });

  it("mempertahankan penanda gambar dari atribut src/alt", () => {
    const out = htmlToTextWithMarkers('<p>Perhatikan</p><p><img src="[[IMG:0]]" /></p><p>A. <img alt="[[IMG:1]]" src="x"></p>');
    expect(out).toContain("[[IMG:0]]");
    expect(out).toContain("[[IMG:1]]");
  });

  it("img tanpa penanda dibuang", () => {
    const out = htmlToTextWithMarkers('<p>Teks <img src="logo.png"> lanjut</p>');
    expect(out).toBe("Teks lanjut");
  });

  it("<br> jadi newline & entity didecode", () => {
    const out = htmlToTextWithMarkers("<p>Roti &amp; Susu<br>baris 2</p>");
    expect(out).toBe("Roti & Susu\nbaris 2");
  });

  it("sel tabel dipisah spasi", () => {
    const out = htmlToTextWithMarkers("<table><tr><td>Indonesia</td><td>Jakarta</td></tr></table>");
    expect(out).toContain("Indonesia Jakarta");
  });
});
