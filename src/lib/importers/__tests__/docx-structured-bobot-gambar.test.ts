import { describe, it, expect } from "vitest";
import { parseDocxStructured } from "../docx-structured";
import { buildQuestion } from "../build-question";

// Pola dari file guru (IPA 8 ASAS): nomor & huruf opsi dari auto-numbering Word,
// "Kunci : x" dan "Bobot : 3" diketik di bawah tiap soal (format mammoth).

describe("parseDocxStructured — bobot, elipsis berspasi, opsi gambar, kunci esai", () => {
  it("baris 'Bobot : 3' menjadi bobot soal dan tidak bocor ke soal berikutnya", () => {
    const html =
      "<ol><li>Maag merupakan gangguan pencernaan yang terjadi pada organ…</li>" +
      "<li>Usus</li><li>Mulut</li><li>Lambung</li><li>Kerongkongan</li></ol>" +
      "<p>Kunci : c</p><p>Bobot : 3</p>" +
      "<ol><li>Tempat pertukaran oksigen dengan karbon dioksida disebut . . .</li>" +
      "<li>Bronkus</li><li>Alveolus</li></ol>" +
      "<p>Kunci : b</p><p>Bobot : 2,5</p>";
    const qs = parseDocxStructured(html);
    expect(qs).toHaveLength(2);
    expect(qs[0].bobot).toBe(3);
    expect(qs[0].kunci).toBe("C");
    expect(qs[1].teks_soal).toBe("Tempat pertukaran oksigen dengan karbon dioksida disebut . . .");
    expect(qs[1].bobot).toBe(2.5);
  });

  it("stem berakhir titik berspasi '. . . .' memulai soal baru walau soal sebelumnya belum lengkap", () => {
    const html =
      "<ol><li>Organ yang berfungsi memompa darah ke seluruh tubuh adalah . . . .</li>" +
      '<li><img src="[[IMG:0]]" /></li></ol>' +
      '<p><img src="[[IMG:1]]" /></p><p><img src="[[IMG:2]]" /></p><p><img src="[[IMG:3]]" /></p>' +
      "<p>Kunci : b</p><p>Bobot : 3</p>" +
      "<ol><li>Letak jantung dalam tubuh kita adalah di . . . .</li>" +
      "<li>rongga perut sebelah kanan</li><li>rongga dada sebelah kanan</li>" +
      "<li>rongga perut sebelah kiri</li><li>rongga dada sebelah kiri</li></ol>" +
      "<p>Kunci : d</p>";
    const qs = parseDocxStructured(html);
    expect(qs).toHaveLength(2);
    expect(qs[1].teks_soal).toBe("Letak jantung dalam tubuh kita adalah di . . . .");
    expect(qs[1].options.map((o) => o.teks)).toEqual([
      "rongga perut sebelah kanan",
      "rongga dada sebelah kanan",
      "rongga perut sebelah kiri",
      "rongga dada sebelah kiri",
    ]);
    expect(qs[1].kunci).toBe("D");
  });

  it("opsi berupa gambar (tanpa teks) menjadi opsi A–D sesuai urutan dokumen", () => {
    const html =
      "<ol><li>Organ yang berfungsi memompa darah ke seluruh tubuh adalah . . . .</li>" +
      '<li><img src="[[IMG:0]]" /></li></ol>' +
      '<p><img src="[[IMG:1]]" /></p><p><img src="[[IMG:2]]" /></p><p><img src="[[IMG:3]]" /></p>' +
      "<p>Kunci : b</p>";
    const [q] = parseDocxStructured(html);
    expect(q.jenis).toBe("pilihan_ganda");
    expect(q.gambarRef).toBeUndefined();
    expect(q.options.map((o) => o.gambarRef)).toEqual([0, 1, 2, 3]);
    expect(q.options.map((o) => o.is_correct)).toEqual([false, true, false, false]);
  });

  it("satu gambar sebelum opsi teks tetap menjadi gambar soal", () => {
    const html =
      "<ol><li>Gambar berikut menunjukkan bagian darah yang disebut...</li></ol>" +
      '<p><img src="[[IMG:5]]" /></p>' +
      "<ol><li>sel darah merah</li><li>sel darah putih</li><li>plasma darah</li></ol>" +
      "<p>Kunci : a</p>";
    const [q] = parseDocxStructured(html);
    expect(q.gambarRef).toBe(5);
    expect(q.options).toHaveLength(3);
    expect(q.kunci).toBe("A");
  });

  it("kunci esai berupa pembahasan tidak masuk teks soal", () => {
    const html =
      "<ol><li>Sebuah balok ditarik dengan gaya 40 Newton. Jika usahanya 400 Joule, hitunglah besar perpindahannya!</li></ol>" +
      "<p>Kunci : s = W / F = 400 J / 40 N = 10 meter</p><p>Bobot : 3</p>";
    const [q] = parseDocxStructured(html);
    expect(q.jenis).toBe("essay");
    expect(q.teks_soal).not.toContain("Kunci");
    expect(q.teks_soal).not.toContain("10 meter");
    expect(q.bobot).toBe(3);
  });

  it("kunci teks pendek pada soal tanpa opsi menjadi isian singkat", () => {
    const html = "<ol><li>Organ penghasil empedu adalah . . . .</li></ol><p>Kunci : Hati | hepar</p>";
    const [q] = parseDocxStructured(html);
    expect(q.jenis).toBe("isian_singkat");
    expect(q.jawaban).toEqual(["Hati", "hepar"]);
  });

  it("kunci panjang berhuruf ('C. Usus halus') tetap terbaca sebagai huruf", () => {
    const html =
      "<ol><li>Penyerapan sari-sari makanan terjadi pada…</li>" +
      "<li>Kerongkongan</li><li>Lambung</li><li>Usus halus</li></ol>" +
      "<p>Kunci: C. Usus halus (penyerapan oleh vili)</p>" +
      "<ol><li>Maag terjadi pada organ…</li><li>Usus</li><li>Lambung</li></ol>";
    const qs = parseDocxStructured(html);
    expect(qs[0].kunci).toBe("C");
    expect(qs[1].teks_soal).toBe("Maag terjadi pada organ…");
  });

  it("nomor soal yang diketik manual dibuang dari teks soal", () => {
    const html =
      "<p>2. Berikut ini hal-hal yang terjadi di usus halus, kecuali…</p>" +
      "<ol><li>penyerapan sari-sari makanan</li><li>pembusukan sisa makanan</li></ol>" +
      "<p>Kunci : b</p>";
    const [q] = parseDocxStructured(html);
    expect(q.teks_soal).toBe("Berikut ini hal-hal yang terjadi di usus halus, kecuali…");
    expect(q.kunci).toBe("B");
  });
});

describe("buildQuestion — kunci pembahasan pada soal tanpa opsi", () => {
  const base = {
    nomor: 1,
    teks_soal: "Tentukan usaha yang dilakukan gaya pada kotak!",
    gambar: null,
    bobot: 3,
    options: [],
    pairs: [],
    tipeRaw: null,
    source: "docx" as const,
  };

  it("pembahasan panjang → essay, bukan isian singkat", () => {
    const q = buildQuestion({ ...base, kunciRaw: "W = F × s = 12 N × 4 m = 48 Joule", hasAnswerLabel: true });
    expect(q.jenis).toBe("essay");
  });

  it("jawaban singkat tetap isian singkat", () => {
    const q = buildQuestion({ ...base, kunciRaw: "48 Joule", hasAnswerLabel: true });
    expect(q.jenis).toBe("isian_singkat");
    expect(q.jawaban).toEqual(["48 Joule"]);
  });
});
