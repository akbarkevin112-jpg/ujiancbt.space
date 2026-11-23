import { describe, it, expect } from "vitest";
import { cleanImportedQuestions, cleanImportedText } from "../clean-text";
import { parseTextToQuestions } from "../base-text-importer";

describe("cleanImportedText", () => {
  it("membuang penanda sitasi AI", () => {
    expect(cleanImportedText("Where can he breathe deeply?[cite: 2]")).toBe("Where can he breathe deeply?");
    expect(cleanImportedText("Rest [cite: 1, 3]")).toBe("Rest");
    expect(cleanImportedText("[cite_start]Dr. Nia: Hello")).toBe("Dr. Nia: Hello");
  });

  it("membuang baris pemisah yang berdiri sendiri", () => {
    expect(cleanImportedText("Pertanyaan?\n---")).toBe("Pertanyaan?");
    expect(cleanImportedText("Bagian 1\n***\nBagian 2")).toBe("Bagian 1\nBagian 2");
  });

  it("tidak menyentuh garis isian di dalam kalimat dan menjaga enter dialog", () => {
    expect(cleanImportedText("My brother is _____ than me. (tall)")).toBe("My brother is _____ than me. (tall)");
    expect(cleanImportedText("Rian: Hey Dev!\nDev: I'm tired.\nWhat should Dev buy?")).toBe("Rian: Hey Dev!\nDev: I'm tired.\nWhat should Dev buy?");
  });
});

describe("import soal dialog dari dokumen", () => {
  const doc = [
    "1. Dr. Nia: Hello, Dev. You look tired. What is the problem?",
    "Dev.: I'm always tired, Doctor. I do not feel good.",
    "Dr. Nia: Rest and sleep!",
    "Where can Dev go to breathe deeply?[cite: 2]",
    "---",
    "A. The park",
    "B. The mall[cite: 1]",
    "C. The office",
    "D. The bus",
    "E. The kitchen",
    "Kunci : A",
  ].join("\n");

  it("nomor di depan teks dialog: baris dialog tetap terpisah dan sisa AI terbuang", () => {
    const [q] = cleanImportedQuestions(parseTextToQuestions(doc, "docx"));
    expect(q.teks_soal.split("\n")).toEqual([
      "Dr. Nia: Hello, Dev. You look tired. What is the problem?",
      "Dev.: I'm always tired, Doctor. I do not feel good.",
      "Dr. Nia: Rest and sleep!",
      "Where can Dev go to breathe deeply?",
    ]);
    expect(q.options.map((o) => o.teks)).toEqual(["The park", "The mall", "The office", "The bus", "The kitchen"]);
  });
});
