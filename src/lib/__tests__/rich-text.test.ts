import { describe, it, expect } from "vitest";
import { toEditorHtml } from "@/lib/rich-text";

describe("toEditorHtml", () => {
  it("mempertahankan tiap baris dialog sebagai baris baru", () => {
    const dialog = "Dr. Nia: Hello, Dev.\nDev.: I'm always tired.\nDr. Nia: Hmm.";
    expect(toEditorHtml(dialog)).toBe("<p>Dr. Nia: Hello, Dev.<br>Dev.: I'm always tired.<br>Dr. Nia: Hmm.</p>");
  });

  it("baris kosong memisahkan paragraf", () => {
    expect(toEditorHtml("Teks bacaan baris 1\nbaris 2\n\nPertanyaan?")).toBe("<p>Teks bacaan baris 1<br>baris 2</p><p>Pertanyaan?</p>");
  });

  it("membiarkan teks satu baris dan HTML editor apa adanya", () => {
    expect(toEditorHtml("Apa ibukota Indonesia?")).toBe("Apa ibukota Indonesia?");
    expect(toEditorHtml("<p>Satu</p><p>Dua</p>")).toBe("<p>Satu</p><p>Dua</p>");
    expect(toEditorHtml("")).toBe("");
  });

  it("tabel hasil import tetap utuh di antara baris teks", () => {
    const value = "Perhatikan tabel berikut!\n<table><tr><td>1</td></tr></table>\nBerapa jumlahnya?";
    expect(toEditorHtml(value)).toBe("<p>Perhatikan tabel berikut!</p><table><tr><td>1</td></tr></table><p>Berapa jumlahnya?</p>");
  });

  it("menerima enter gaya Windows", () => {
    expect(toEditorHtml("A: Halo\r\nB: Hai")).toBe("<p>A: Halo<br>B: Hai</p>");
  });
});
