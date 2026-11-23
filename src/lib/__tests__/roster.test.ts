import { describe, it, expect } from "vitest";
import { normalizeRosterName, cleanRosterName, parseRosterNames, parseRosterEntries, planRosterNumbers } from "@/lib/roster";

const numbers = (map: Map<string, number>) => Object.fromEntries([...map.entries()].sort((a, b) => a[1] - b[1]));

describe("planRosterNumbers", () => {
  const existing = [
    { nama: "Andi", no_absen: 1 },
    { nama: "Budi", no_absen: 2 },
    { nama: "Citra", no_absen: 3 },
  ];

  it("kelas baru tanpa nomor → 1..N sesuai urutan daftar", () => {
    expect(numbers(planRosterNumbers([], parseRosterEntries("Zaki\nAndi\nBudi"), false))).toEqual({ zaki: 1, andi: 2, budi: 3 });
  });

  it("menambah siswa pindahan → nomor setelah yang terbesar, nama lama tidak berubah", () => {
    expect(numbers(planRosterNumbers(existing, parseRosterEntries("Dodi\nAndi"), false))).toEqual({ dodi: 4 });
  });

  it("nomor yang ditulis dipakai, termasuk untuk nama lama", () => {
    expect(numbers(planRosterNumbers(existing, parseRosterEntries("3. Andi\n1. Citra"), false))).toEqual({ citra: 1, andi: 3 });
  });

  it("atur ulang: urutan daftar jadi nomor absen, nama lama yang tak tercantum di belakang", () => {
    expect(numbers(planRosterNumbers(existing, parseRosterEntries("Citra\nDodi\nAndi"), true))).toEqual({
      citra: 1,
      dodi: 2,
      andi: 3,
      budi: 4,
    });
  });
});

describe("normalizeRosterName", () => {
  it("trim, lowercase, dan rapatkan spasi ganda", () => {
    expect(normalizeRosterName("  Andi   Saputra ")).toBe("andi saputra");
    expect(normalizeRosterName("ANDI")).toBe("andi");
  });

  it("menyamakan variasi ejaan yang setara", () => {
    expect(normalizeRosterName("Budi  Santoso")).toBe(normalizeRosterName("budi santoso "));
  });
});

describe("cleanRosterName", () => {
  it("merapikan spasi tapi mempertahankan kapitalisasi asli", () => {
    expect(cleanRosterName("  Citra   Lestari ")).toBe("Citra Lestari");
  });
});

describe("parseRosterNames", () => {
  it("memisah per baris, membuang kosong, merapikan", () => {
    const out = parseRosterNames("Andi Saputra\n  Budi Santoso \n\n\nCitra Lestari\n");
    expect(out).toEqual(["Andi Saputra", "Budi Santoso", "Citra Lestari"]);
  });

  it("dedup case-insensitive, pertahankan bentuk pertama", () => {
    const out = parseRosterNames("Andi\nandi\nANDI  \nBudi");
    expect(out).toEqual(["Andi", "Budi"]);
  });

  it("menangani CRLF (paste dari Excel/Word)", () => {
    const out = parseRosterNames("Siti\r\nRina\r\n");
    expect(out).toEqual(["Siti", "Rina"]);
  });

  it("daftar kosong menghasilkan array kosong", () => {
    expect(parseRosterNames("\n\n   \n")).toEqual([]);
  });
});

describe("parseRosterEntries (nomor absen)", () => {
  it("membaca nomor di depan nama dalam berbagai format", () => {
    const text = ["1. Andi Saputra", "2) Budi Santoso", "3 - Citra Lestari", "4\tDewi Anggraini", "5 Eko Prasetyo"].join("\n");
    expect(parseRosterEntries(text)).toEqual([
      { nama: "Andi Saputra", no: 1 },
      { nama: "Budi Santoso", no: 2 },
      { nama: "Citra Lestari", no: 3 },
      { nama: "Dewi Anggraini", no: 4 },
      { nama: "Eko Prasetyo", no: 5 },
    ]);
  });

  it("tanpa nomor → no null, urutan daftar dipertahankan", () => {
    expect(parseRosterEntries("Zaki\nAndi")).toEqual([
      { nama: "Zaki", no: null },
      { nama: "Andi", no: null },
    ]);
  });

  it("melewati baris judul kolom yang ikut tersalin dari Excel", () => {
    expect(parseRosterNames("No\tNama\n1\tAndi\nNama Siswa\n2\tBudi")).toEqual(["Andi", "Budi"]);
  });

  it("nama berawalan inisial tetap utuh, NIS panjang tidak dianggap nomor absen", () => {
    expect(parseRosterEntries("M. Rizki\n12345678 Sinta")).toEqual([
      { nama: "M. Rizki", no: null },
      { nama: "12345678 Sinta", no: null },
    ]);
  });
});
