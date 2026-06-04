import { describe, it, expect } from "vitest";
import { sanitizeRichText } from "../sanitize";

describe("sanitizeRichText — buang vektor XSS", () => {
  it("buang <script>", () => {
    const out = sanitizeRichText('Soal <script>alert(1)</script> nomor 1');
    expect(out).not.toContain("<script");
    expect(out).toContain("Soal");
    expect(out).toContain("nomor 1");
  });

  it("buang handler onerror pada <img>", () => {
    const out = sanitizeRichText('<img src="x" onerror="alert(document.cookie)">');
    expect(out).not.toContain("onerror");
    expect(out).not.toContain("alert");
  });

  it("buang <iframe> dan href javascript:", () => {
    expect(sanitizeRichText('<iframe src="evil"></iframe>')).not.toContain("<iframe");
    const a = sanitizeRichText('<a href="javascript:alert(1)">x</a>');
    expect(a).not.toContain("javascript:");
  });

  it("buang event handler pada elemen biasa", () => {
    const out = sanitizeRichText('<p onmouseover="steal()">teks</p>');
    expect(out).not.toContain("onmouseover");
    expect(out).toContain("teks");
  });
});

describe("sanitizeRichText — pertahankan format aman", () => {
  it("pertahankan tag format dasar", () => {
    const out = sanitizeRichText("<p><strong>tebal</strong> dan <em>miring</em><br/>baris</p>");
    expect(out).toContain("<strong>");
    expect(out).toContain("<em>");
    expect(out).toContain("tebal");
  });

  it("pertahankan list & gambar https", () => {
    const out = sanitizeRichText('<ul><li>a</li></ul><img src="https://x/y.png" alt="g">');
    expect(out).toContain("<li>");
    expect(out).toContain("https://x/y.png");
  });

  it("pertahankan span warna (style aman)", () => {
    const out = sanitizeRichText('<span style="color:red">merah</span>');
    expect(out).toContain("merah");
    expect(out.toLowerCase()).toContain("color");
  });
});

describe("sanitizeRichText — rumus & teks utuh", () => {
  it("pertahankan $...$ verbatim termasuk < > &", () => {
    const out = sanitizeRichText("Nilai $x < 5$ dan $a > b$ serta $p \\& q$");
    expect(out).toContain("$x < 5$");
    expect(out).toContain("$a > b$");
    expect(out).toContain("$p \\& q$");
  });

  it("pertahankan $$...$$ display", () => {
    const out = sanitizeRichText("$$\\frac{a}{b} < c$$");
    expect(out).toContain("$$\\frac{a}{b} < c$$");
  });

  it("TIDAK merusak teks 'RM0' (nonce anti-tabrakan)", () => {
    const out = sanitizeRichText("Harga RM0 sampai RM100 dan $x^2$");
    expect(out).toContain("RM0");
    expect(out).toContain("RM100");
    expect(out).toContain("$x^2$");
  });

  it("input kosong/null aman", () => {
    expect(sanitizeRichText("")).toBe("");
    expect(sanitizeRichText(null)).toBe("");
    expect(sanitizeRichText(undefined)).toBe("");
  });

  it("XSS di luar rumus dibuang, rumus tetap", () => {
    const out = sanitizeRichText('$x$<img src=x onerror=alert(1)>$y$');
    expect(out).not.toContain("onerror");
    expect(out).toContain("$x$");
    expect(out).toContain("$y$");
  });
});
