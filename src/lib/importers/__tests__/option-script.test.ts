import { describe, it, expect, beforeAll } from "vitest";
import { convertSupSubHtml, toggleScript } from "../sup-sub";
import { parseDocxStructured } from "../docx-structured";
import { htmlToScriptText } from "@/lib/sup-sub-paste";

// DOMParser untuk tes tempel (di browser sudah tersedia).
beforeAll(async () => {
  const lib = "jsdom"; // jsdom lama (dep. transitif) — hanya API jsdom() yang dipakai
  const { jsdom } = (await import(lib)) as { jsdom: (html: string) => Document };
  (globalThis as { DOMParser?: unknown }).DOMParser = jsdom("").defaultView!.DOMParser;
});

describe("tombol x² / x₂ di kolom opsi", () => {
  it("teks terpilih jadi pangkat/indeks", () => {
    expect(toggleScript("22", "sup")).toBe("²²");
    expect(toggleScript("-1", "sup")).toBe("⁻¹");
    expect(toggleScript("2", "sub")).toBe("₂");
  });

  it("klik lagi mengembalikan ke teks biasa (toggle)", () => {
    expect(toggleScript("²²", "sup")).toBe("22");
    expect(toggleScript("⁻¹", "sup")).toBe("-1");
    expect(toggleScript("₂", "sub")).toBe("2");
  });

  it("spasi tepi dipertahankan, karakter tanpa padanan → notasi ^{…}", () => {
    expect(toggleScript(" 23 ", "sup")).toBe(" ²³ ");
    expect(toggleScript("q", "sup")).toBe("^{q}");
    expect(toggleScript("2²", "sup")).toBe("²²");
  });
});

describe("tempel dari Word/Google Docs ke kolom opsi", () => {
  it("<sup>/<sub> dari Word jadi Unicode", () => {
    const html =
      "<html><head><style>p{margin:0}</style></head><body><!--StartFragment-->" +
      "<p class=MsoNormal><span>1,505 × 10<sup>22</sup>\n molekul<o:p></o:p></span></p><!--EndFragment--></body></html>";
    expect(htmlToScriptText(html)).toBe("1,505 × 10²² molekul");
    expect(htmlToScriptText("<p>NH<sub>3</sub> dan H<sub>2</sub>O</p>")).toBe("NH₃ dan H₂O");
  });

  it("vertical-align dari Google Docs juga terbaca", () => {
    const html = '<span>6,02 × 10</span><span style="font-size:0.6em;vertical-align:super">23</span>';
    expect(htmlToScriptText(html)).toBe("6,02 × 10²³");
  });

  it("tanpa pangkat/indeks → null (tempel biasa)", () => {
    expect(htmlToScriptText("<p>0,125 mol</p>")).toBeNull();
    expect(htmlToScriptText("")).toBeNull();
  });
});

describe("import Word: pangkat di opsi kimia", () => {
  it("opsi 10²² tidak berubah jadi 1022", () => {
    const html = convertSupSubHtml(
      "<p>2. Jumlah molekul dalam 0,25 mol NH<sub>3</sub> adalah .... (L = 6,02 × 10<sup>23</sup>)</p>" +
        "<p>A. 1,505 × 10<sup>22</sup> molekul</p><p>B. 1,505 × 10<sup>23</sup> molekul</p>" +
        "<p>C. 3,010 × 10<sup>23</sup> molekul</p><p>Kunci: B</p>"
    );
    const [q] = parseDocxStructured(html);
    expect(q.teks_soal).toContain("NH₃");
    expect(q.options.map((o) => o.teks)).toEqual(["1,505 × 10²² molekul", "1,505 × 10²³ molekul", "3,010 × 10²³ molekul"]);
    expect(q.kunci).toBe("B");
  });
});
