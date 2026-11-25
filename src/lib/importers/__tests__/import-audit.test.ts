import { describe, it, expect } from "vitest";
import { AUDIT_NOTE, auditDocument, fingerprintFromHtml, questionAuditNotes } from "../import-audit";
import { validateParsedQuestions } from "../validate-import";
import type { ParsedQuestion } from "../types";

function pg(nomor: number, extra: Partial<ParsedQuestion> = {}): ParsedQuestion {
  return {
    nomor,
    jenis: "pilihan_ganda",
    teks_soal: `Soal nomor ${nomor} adalah …`,
    options: [
      { key: "A", teks: "satu", is_correct: true },
      { key: "B", teks: "dua", is_correct: false },
    ],
    kunci: "A",
    bobot: 3,
    ...extra,
  };
}

const fp = (over: Partial<ReturnType<typeof fingerprintFromHtml>> = {}) => ({
  questionNumbers: null,
  kunciLines: 0,
  bobotLines: 0,
  images: 0,
  ...over,
});

describe("fingerprintFromHtml", () => {
  it("menghitung nomor soal Word, baris Kunci/Bobot, dan gambar", () => {
    const html =
      "<ol><li>[[LR:Q]]Soal satu…</li><li>[[LR:O]]a</li></ol><p>Kunci: A</p><p>Bobot: 3</p>" +
      '<ol><li>[[LR:Q]]Soal dua…</li></ol><p><img src="[[IMG:0]]" /></p><p>Kunci : b</p><p>Bobot : 2,5</p>' +
      "<p>KUNCI JAWABAN</p>";
    expect(fingerprintFromHtml(html)).toEqual({ questionNumbers: 2, kunciLines: 2, bobotLines: 2, images: 1 });
  });

  it("tanpa penomoran Word → questionNumbers null", () => {
    expect(fingerprintFromHtml("<p>1. Soal…</p><p>A. x</p>").questionNumbers).toBeNull();
  });
});

describe("questionAuditNotes", () => {
  it("soal rapi tanpa catatan", () => {
    expect(questionAuditNotes([pg(1), pg(2), pg(3)]).every((n) => n.length === 0)).toBe(true);
  });

  it("opsi A/B/C dan Kunci/Bobot tertempel di teks soal esai", () => {
    const merged: ParsedQuestion = {
      nomor: 1,
      jenis: "essay",
      teks_soal: "Kata sejarah berarti … A. Penelitian B. Pohon C. Cerita D. Waktu Kunci: B Bobot: 2",
      options: [],
      kunci: null,
      bobot: null,
    };
    const [notes] = questionAuditNotes([merged]);
    expect(notes).toContain(AUDIT_NOTE.embeddedOptions);
    expect(notes).toContain(AUDIT_NOTE.embeddedKey);
  });

  it("bobot 0 ditandai hanya bila mayoritas soal berbobot", () => {
    const qs = [pg(1), pg(2), pg(3), pg(4), pg(5, { bobot: null, jenis: "essay", options: [], kunci: null })];
    expect(questionAuditNotes(qs)[4]).toContain(AUDIT_NOTE.missingBobot);
    const tanpaBobot = [1, 2, 3].map((n) => pg(n, { bobot: null }));
    expect(questionAuditNotes(tanpaBobot).every((n) => n.length === 0)).toBe(true);
  });
});

describe("auditDocument", () => {
  it("hasil cocok dengan sidik jari → tanpa catatan", () => {
    const qs = [pg(1), pg(2), pg(3)];
    expect(auditDocument(qs, fp({ questionNumbers: 3, kunciLines: 3, bobotLines: 3 }))).toEqual([]);
  });

  it("soal lebih sedikit dari nomor Word → kemungkinan tergabung", () => {
    const notes = auditDocument([pg(1), pg(2)], fp({ questionNumbers: 3 }));
    expect(notes[0]).toMatch(/3 nomor soal, tetapi hanya 2 soal terbaca/);
  });

  it("soal lebih banyak + ada yang janggal → kemungkinan terpecah", () => {
    const pecahan = pg(4, { jenis: "essay", options: [], kunci: null, bobot: null });
    const notes = auditDocument([pg(1), pg(2), pg(3), pecahan], fp({ questionNumbers: 3 }));
    expect(notes[0]).toMatch(/3 nomor soal, tetapi terbaca 4 soal, 1 di antaranya janggal/);
  });

  it("soal lebih banyak tapi semuanya wajar (mis. soal di luar daftar nomor) → diam", () => {
    expect(auditDocument([pg(1), pg(2), pg(3), pg(4)], fp({ questionNumbers: 3 }))).toEqual([]);
  });

  it("baris Kunci lebih banyak dari soal → tergabung", () => {
    expect(auditDocument([pg(1), pg(2), pg(3)], fp({ kunciLines: 5 }))[0]).toMatch(/5 baris Kunci/);
  });

  it("baris Bobot tidak terpakai semua", () => {
    const qs = [pg(1), pg(2), pg(3, { bobot: null })];
    expect(auditDocument(qs, fp({ bobotLines: 3 })).some((n) => /3 baris Bobot.*hanya 2 soal/.test(n))).toBe(true);
  });

  it("gambar dokumen yang tidak terpasang ke soal/opsi", () => {
    const qs = [pg(1, { gambarRef: 0 }), pg(2)];
    expect(auditDocument(qs, fp({ images: 3 }))[0]).toMatch(/^2 gambar di file tidak terpasang/);
  });
});

describe("validateParsedQuestions memuat catatan pemeriksa", () => {
  it("catatan per soal masuk ke _warnings tanpa memblokir", () => {
    const rows = validateParsedQuestions([
      pg(1),
      pg(2),
      pg(3),
      { nomor: 4, jenis: "essay", teks_soal: "Jelaskan proses fotosintesis! Kunci: cahaya", options: [], kunci: null, bobot: null },
    ]);
    expect(rows[3]._warnings).toContain(AUDIT_NOTE.embeddedKey);
    expect(rows[3]._warnings).toContain(AUDIT_NOTE.missingBobot);
    expect(rows[3]._errors).toEqual([]);
  });
});
