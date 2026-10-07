import { describe, it, expect } from "vitest";
import { buildExamPages, buildNavSegments, type PaginationQuestion } from "@/lib/exam-pagination";

const q = (over: Partial<PaginationQuestion> = {}): PaginationQuestion => ({
  terikat_sebelumnya: false,
  gabung_halaman_sebelumnya: false,
  ...over,
});

describe("buildExamPages", () => {
  it("N=1 (default) -> tiap soal halaman sendiri, tanpa penggabungan apa pun", () => {
    const questions = Array.from({ length: 5 }, () => q());
    expect(buildExamPages(questions, 1)).toEqual([[0], [1], [2], [3], [4]]);
  });

  it("N=1 + soal berantai (terikat_sebelumnya) -> TIDAK ikut digabung (perilaku lama)", () => {
    const questions = [q(), q({ terikat_sebelumnya: true }), q({ terikat_sebelumnya: true }), q()];
    expect(buildExamPages(questions, 1)).toEqual([[0], [1], [2], [3]]);
  });

  it("N=3 -> digabung rata 3 per halaman", () => {
    const questions = Array.from({ length: 7 }, () => q());
    expect(buildExamPages(questions, 3)).toEqual([[0, 1, 2], [3, 4, 5], [6]]);
  });

  it("N=2 + blok berantai lebih panjang dari N -> halaman diperpanjang, blok tak dipecah", () => {
    // soal 0,1,2,3 satu blok berantai (index 1-3 terikat ke sebelumnya), soal 4 & 5 biasa.
    const questions = [
      q(),
      q({ terikat_sebelumnya: true }),
      q({ terikat_sebelumnya: true }),
      q({ terikat_sebelumnya: true }),
      q(),
      q(),
    ];
    expect(buildExamPages(questions, 2)).toEqual([[0, 1, 2, 3], [4, 5]]);
  });

  it("contoh dari user: soal 1-5 gabung, 6 & 7 sendiri, 8-10 gabung, 11 & 12 sendiri (N=1)", () => {
    // 0-based: index 0-4 = soal 1-5, index 5 = soal6, index 6 = soal7,
    // index 7-9 = soal 8-10, index 10 = soal11, index 11 = soal12.
    const questions = [
      q(), // soal1
      q({ gabung_halaman_sebelumnya: true }), // soal2
      q({ gabung_halaman_sebelumnya: true }), // soal3
      q({ gabung_halaman_sebelumnya: true }), // soal4
      q({ gabung_halaman_sebelumnya: true }), // soal5
      q(), // soal6
      q(), // soal7
      q(), // soal8
      q({ gabung_halaman_sebelumnya: true }), // soal9
      q({ gabung_halaman_sebelumnya: true }), // soal10
      q(), // soal11
      q(), // soal12
    ];
    expect(buildExamPages(questions, 1)).toEqual([
      [0, 1, 2, 3, 4],
      [5],
      [6],
      [7, 8, 9],
      [10],
      [11],
    ]);
  });

  it("gabung_halaman_sebelumnya dihormati SELALU, walau N>1 (independen dari N)", () => {
    const questions = [q(), q({ gabung_halaman_sebelumnya: true }), q({ gabung_halaman_sebelumnya: true }), q(), q()];
    // N=2: fill [0,1] (count=2), lanjut tarik index2 krn gabung=true -> [0,1,2].
    expect(buildExamPages(questions, 2)).toEqual([[0, 1, 2], [3, 4]]);
  });

  it("gabungan custom bisa tumpang tindih dengan blok berantai tanpa error", () => {
    const questions = [q(), q({ terikat_sebelumnya: true, gabung_halaman_sebelumnya: true }), q()];
    expect(buildExamPages(questions, 1)).toEqual([[0, 1], [2]]);
  });

  it("array kosong -> tidak ada halaman", () => {
    expect(buildExamPages([], 1)).toEqual([]);
  });

  it("N tidak valid (0/negatif/NaN) -> dianggap 1", () => {
    const questions = [q(), q()];
    expect(buildExamPages(questions, 0)).toEqual([[0], [1]]);
    expect(buildExamPages(questions, -5)).toEqual([[0], [1]]);
    expect(buildExamPages(questions, NaN)).toEqual([[0], [1]]);
  });
});

describe("buildNavSegments", () => {
  it("tanpa penggabungan → satu grid polos berisi semua nomor (tampilan lama)", () => {
    expect(buildNavSegments([[0], [1], [2], [3]])).toEqual([{ kind: "plain", indices: [0, 1, 2, 3] }]);
  });

  it("halaman bergabung jadi kotak; nomor tunggal di sekitarnya tetap satu grid", () => {
    expect(buildNavSegments([[0, 1, 2, 3, 4], [5], [6], [7, 8, 9], [10], [11]])).toEqual([
      { kind: "group", pageIndex: 0, indices: [0, 1, 2, 3, 4] },
      { kind: "plain", indices: [5, 6] },
      { kind: "group", pageIndex: 3, indices: [7, 8, 9] },
      { kind: "plain", indices: [10, 11] },
    ]);
  });

  it("tanpa soal → tanpa segmen", () => {
    expect(buildNavSegments([])).toEqual([]);
  });
});
