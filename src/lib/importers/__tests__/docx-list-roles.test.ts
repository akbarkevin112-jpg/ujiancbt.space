import { describe, it, expect, vi } from "vitest";
import JSZip from "jszip";

vi.mock("../upload-image", () => ({ uploadImportImage: async () => "https://cdn.test/img.png" }));

import { parseDocxBuffer } from "../docx-importer";
import { decideListRoles, stripListRoleMarkers } from "../docx-list-roles";

// ---------- Pembuat .docx minimal (XML Word asli → mammoth & numbering.xml ikut diuji) ----------

type Para = string | { text: string; num: number; lvl?: number } | { lines: string[]; num?: number };

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

function paraXml(p: Para): string {
  const numPr = (num?: number, lvl = 0) =>
    num ? `<w:pPr><w:numPr><w:ilvl w:val="${lvl}"/><w:numId w:val="${num}"/></w:numPr></w:pPr>` : "";
  if (typeof p === "string") return `<w:p><w:r><w:t xml:space="preserve">${esc(p)}</w:t></w:r></w:p>`;
  if ("lines" in p) {
    const runs = p.lines.map((l, i) => `${i ? "<w:r><w:br/></w:r>" : ""}<w:r><w:t xml:space="preserve">${esc(l)}</w:t></w:r>`);
    return `<w:p>${numPr(p.num)}${runs.join("")}</w:p>`;
  }
  return `<w:p>${numPr(p.num, p.lvl)}<w:r><w:t xml:space="preserve">${esc(p.text)}</w:t></w:r></w:p>`;
}

/** numId di `decimal` = daftar angka; numId lain = huruf (opsi, satu daftar per soal). */
function numberingXml(maxNum: number, decimal: number[]): string {
  const abs = (id: number, fmt: string) =>
    `<w:abstractNum w:abstractNumId="${id}"><w:lvl w:ilvl="0"><w:start w:val="1"/><w:numFmt w:val="${fmt}"/><w:lvlText w:val="%1."/></w:lvl></w:abstractNum>`;
  const nums = Array.from({ length: maxNum }, (_, i) => `<w:num w:numId="${i + 1}"><w:abstractNumId w:val="${decimal.includes(i + 1) ? 0 : 1}"/></w:num>`);
  return (
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>` +
    `<w:numbering xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">` +
    abs(0, "decimal") +
    abs(1, "lowerLetter") +
    nums.join("") +
    `</w:numbering>`
  );
}

async function buildDocx(paras: Para[], decimal: number[] = [1]): Promise<Buffer> {
  const zip = new JSZip();
  zip.file(
    "[Content_Types].xml",
    `<?xml version="1.0" encoding="UTF-8"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">` +
      `<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>` +
      `<Default Extension="xml" ContentType="application/xml"/>` +
      `<Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/>` +
      `<Override PartName="/word/numbering.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.numbering+xml"/>` +
      `</Types>`
  );
  zip.file(
    "_rels/.rels",
    `<?xml version="1.0" encoding="UTF-8"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">` +
      `<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/>` +
      `</Relationships>`
  );
  zip.file(
    "word/_rels/document.xml.rels",
    `<?xml version="1.0" encoding="UTF-8"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">` +
      `<Relationship Id="rId9" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/numbering" Target="numbering.xml"/>` +
      `</Relationships>`
  );
  const maxNum = Math.max(1, ...paras.map((p) => (typeof p === "object" && "num" in p && p.num ? p.num : 0)));
  zip.file("word/numbering.xml", numberingXml(maxNum, decimal));
  zip.file(
    "word/document.xml",
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>` +
      `<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body>` +
      paras.map(paraXml).join("") +
      `</w:body></w:document>`
  );
  return (await zip.generateAsync({ type: "nodebuffer" })) as Buffer;
}

/** Soal: stem bernomor angka (numId 1), opsi berhuruf (numId tersendiri), lalu Kunci & Bobot. */
function q(stem: string, optNum: number, options: string[], kunci: string, bobot = 3): Para[] {
  return [{ text: stem, num: 1 }, ...options.map((o) => ({ text: o, num: optNum })), `Kunci: ${kunci}`, `Bobot: ${bobot}`];
}

// ---------- Tes ----------

describe("decideListRoles", () => {
  const P = (numId: string | null, fmt: string | null, ilvl = "0") => ({ numId, ilvl, fmt, skip: false });

  it("huruf = opsi; angka yang berselang = nomor soal; angka berurutan = bukan soal", () => {
    const roles = decideListRoles([
      P("1", "decimal"), // 0 soal
      P("2", "lowerLetter"), // 1 opsi
      P("2", "lowerLetter"), // 2 opsi
      P(null, null), // 3 Kunci
      P("1", "decimal"), // 4 soal
      P("3", "decimal"), // 5 pernyataan 1 (berurutan)
      P("3", "decimal"), // 6 pernyataan 2
      P("3", "decimal"), // 7 pernyataan 3
      P("4", "lowerLetter"), // 8 opsi
      P(null, null), // 9 Kunci
      P("1", "decimal"), // 10 soal
    ]);
    expect([...roles.entries()].sort((a, b) => a[0] - b[0])).toEqual([
      [0, "Q"], [1, "O"], [2, "O"], [4, "Q"], [8, "O"], [10, "Q"],
    ]);
  });

  it("paragraf di tabel tidak ditandai", () => {
    const roles = decideListRoles([{ numId: "2", ilvl: "0", fmt: "lowerLetter", skip: true }]);
    expect(roles.size).toBe(0);
  });

  it("stripListRoleMarkers membuang penanda", () => {
    expect(stripListRoleMarkers("[[LR:O]]Play [[LR:Q]]x")).toBe("Play x");
  });
});

describe("parseDocxBuffer — format daftar Word (end-to-end)", () => {
  it("opsi berhuruf yang berakhir '?' tetap opsi, bukan soal baru", async () => {
    const buf = await buildDocx([
      ...q("I usually … football on Sunday.", 2, ["Play", "Plays", "Don’t plays", "Doesn’t play"], "A"),
      ...q(
        "Change the affirmative below into interrogative. I usually clean the house in the afternoon?",
        3,
        [
          "Do I usually cleans the house in the afternoon?",
          "Do I usually clean the house in the afternoon?",
          "Does I usually clean the house in the afternoon?",
          "Does I usually cleans the house in the afternoon?",
        ],
        "B"
      ),
      ...q("…. they often come to school late?", 4, ["Doesn’t", "Don’t", "Does", "Do"], "D"),
    ]);
    const { data, error } = await parseDocxBuffer(buf);
    expect(error).toBeUndefined();
    expect(data).toHaveLength(3);
    expect(data![1].jenis).toBe("pilihan_ganda");
    expect(data![1].options).toHaveLength(4);
    expect(data![1].kunci).toBe("B");
    expect(data![1].options[1].teks).toBe("Do I usually clean the house in the afternoon?");
    expect(data!.every((x) => x.bobot === 3)).toBe(true);
    // Penanda tidak pernah bocor ke teks.
    expect(JSON.stringify(data)).not.toContain("[[LR:");
  });

  it("'Kunci: False' / 'Kunci: True' menunjuk opsi yang benar", async () => {
    const buf = await buildDocx([
      ...q("Goat eats honey.", 2, ["True", "False"], "False"),
      ...q("Whale produces milk.", 3, ["True", "False"], "True"),
      ...q("Cow produces egg.", 4, ["True", "False"], "False"),
    ]);
    const { data } = await parseDocxBuffer(buf);
    expect(data!.map((x) => [x.jenis, x.kunci])).toEqual([
      ["benar_salah", "B"],
      ["benar_salah", "A"],
      ["benar_salah", "B"],
    ]);
  });

  it("pernyataan bernomor di dalam soal tetap menjadi teks soal", async () => {
    const buf = await buildDocx([
      ...q("Mana yang termasuk organ pencernaan?", 2, ["1 dan 2", "2 dan 3", "1 dan 3", "semua"], "A"),
      { text: "Perhatikan pernyataan berikut!", num: 1 },
      { text: "Memakai masker", num: 5 },
      { text: "Merokok", num: 5 },
      { text: "Rajin berolahraga", num: 5 },
      { text: "Upaya menjaga sistem pernapasan ditunjukkan nomor…", num: 0 } as never,
      { text: "1 dan 2", num: 3 },
      { text: "1 dan 3", num: 3 },
      "Kunci: B",
      "Bobot: 3",
      ...q("Organ penghasil empedu adalah…", 4, ["Hati", "Lambung"], "A"),
    ], [1, 5]);
    const { data } = await parseDocxBuffer(buf);
    expect(data).toHaveLength(3);
    expect(data![1].teks_soal).toBe(
      [
        "Perhatikan pernyataan berikut!",
        "1) Memakai masker",
        "2) Merokok",
        "3) Rajin berolahraga",
        "Upaya menjaga sistem pernapasan ditunjukkan nomor…",
      ].join("\n")
    );
    expect(data![1].options.map((o) => o.teks)).toEqual(["1 dan 2", "1 dan 3"]);
    expect(data![1].kunci).toBe("B");
  });

  it("stem + opsi + Kunci + Bobot dalam satu paragraf (Shift+Enter) dipecah dengan benar", async () => {
    const buf = await buildDocx([
      {
        num: 1,
        lines: [
          "Kata “sejarah” berasal dari bahasa Arab yaitu syajaratun yang memiliki arti …",
          "A. Penelitian",
          "B. Pohon",
          "C. Cerita",
          "D. Waktu",
          "Kunci: B",
          "Bobot: 2",
        ],
      },
      {
        num: 1,
        lines: [
          "Tokoh sejarawan asal Yunani yang dijuluki “Bapak Sejarah” adalah …",
          "A. Aristoteles",
          "B. Plato",
          "C. Herodotus",
          "D. Socrates",
          "Kunci: C",
          "Bobot: 2",
        ],
      },
      {
        num: 1,
        lines: [
          "Orang yang mengalami langsung suatu peristiwa disebut …",
          "A. Saksi sejarah",
          "B. Pelaku sejarah",
          "Kunci: B",
          "Bobot: 2",
        ],
      },
    ]);
    const { data } = await parseDocxBuffer(buf);
    expect(data).toHaveLength(3);
    expect(data![0].jenis).toBe("pilihan_ganda");
    expect(data![0].teks_soal).toBe("Kata “sejarah” berasal dari bahasa Arab yaitu syajaratun yang memiliki arti …");
    expect(data![0].options.map((o) => o.teks)).toEqual(["Penelitian", "Pohon", "Cerita", "Waktu"]);
    expect(data![0].kunci).toBe("B");
    expect(data![0].bobot).toBe(2);
    expect(data![1].kunci).toBe("C");
    expect(data![2].options).toHaveLength(2);
  });
});
