import { describe, it, expect } from "vitest";
import { orderStudents, parseStudentOrderMode, type RosterEntry } from "@/lib/student-order";

type R = { nama: string; kelas: string; score: number | null };

const roster: RosterEntry[] = [
  { kelas: "IX A", nama: "Zaki Ramadhan", no_absen: 1 },
  { kelas: "IX A", nama: "Andi Saputra", no_absen: 2 },
  { kelas: "IX A", nama: "Budi Santoso", no_absen: 3 },
  { kelas: "IX A", nama: "Citra Lestari", no_absen: 4 },
  { kelas: "IX B", nama: "Dewi Anggraini", no_absen: 1 },
  { kelas: "IX B", nama: "Eko Prasetyo", no_absen: 2 },
  // Kelas tanpa peserta sama sekali — tidak boleh muncul sebagai "tidak ikut".
  { kelas: "IX C", nama: "Fajar Nugraha", no_absen: 1 },
];

const results: R[] = [
  { nama: "andi saputra", kelas: "ix a", score: 90 }, // beda huruf besar-kecil tetap cocok
  { nama: "Budi Santoso", kelas: "IX A", score: 60 },
  { nama: "Zaki Ramadhan", kelas: "IX A", score: 75 },
  { nama: "Gilang (tanpa roster)", kelas: "IX A", score: 80 },
  { nama: "Eko Prasetyo", kelas: "IX B", score: null },
];

const view = (rows: ReturnType<typeof orderStudents<R>>) =>
  rows.map((r) => `${r.kelas.toUpperCase()}|${r.noAbsen ?? "-"}|${r.nama}|${r.result ? "ikut" : "tidak"}`);

describe("orderStudents", () => {
  it("absen: per kelas urut nomor absen, siswa tanpa roster di akhir, yang tidak ikut tercantum", () => {
    const out = view(orderStudents(results, roster, "absen", { includeAbsent: true }));
    expect(out).toEqual([
      "IX A|1|Zaki Ramadhan|ikut",
      "IX A|2|andi saputra|ikut",
      "IX A|3|Budi Santoso|ikut",
      "IX A|4|Citra Lestari|tidak",
      "IX A|-|Gilang (tanpa roster)|ikut",
      "IX B|1|Dewi Anggraini|tidak",
      "IX B|2|Eko Prasetyo|ikut",
    ]);
  });

  it("nama: per kelas urut A–Z", () => {
    const out = orderStudents(results, roster, "nama", { includeAbsent: true }).map((r) => r.nama);
    expect(out).toEqual([
      "andi saputra",
      "Budi Santoso",
      "Citra Lestari",
      "Gilang (tanpa roster)",
      "Zaki Ramadhan",
      "Dewi Anggraini",
      "Eko Prasetyo",
    ]);
  });

  it("nilai per kelas: tertinggi dulu, belum dinilai lalu tidak ikut di akhir", () => {
    const out = orderStudents(results, roster, "nilai", { includeAbsent: true }).map((r) => r.nama);
    expect(out).toEqual([
      "andi saputra",
      "Gilang (tanpa roster)",
      "Zaki Ramadhan",
      "Budi Santoso",
      "Citra Lestari",
      "Eko Prasetyo",
      "Dewi Anggraini",
    ]);
  });

  it("nilai keseluruhan (groupByClass false) = peringkat lintas kelas", () => {
    const out = orderStudents(results, roster, "nilai", { groupByClass: false }).map((r) => r.nama);
    expect(out).toEqual(["andi saputra", "Gilang (tanpa roster)", "Zaki Ramadhan", "Budi Santoso", "Eko Prasetyo"]);
  });

  it("tanpa includeAbsent hanya peserta", () => {
    expect(orderStudents(results, roster, "absen").every((r) => r.result !== null)).toBe(true);
  });

  it("roster tanpa nomor absen (sebelum migrasi) → dinomori A–Z", () => {
    const plain = roster.map((r) => ({ ...r, no_absen: null }));
    const out = orderStudents(results, plain, "absen", { includeAbsent: true })
      .filter((r) => r.kelas.toUpperCase() === "IX A")
      .map((r) => `${r.noAbsen ?? "-"} ${r.nama}`);
    expect(out).toEqual(["1 andi saputra", "2 Budi Santoso", "3 Citra Lestari", "4 Zaki Ramadhan", "- Gilang (tanpa roster)"]);
  });

  it("tanpa roster sama sekali tetap urut per kelas lalu nama", () => {
    const out = orderStudents(results, [], "absen", { includeAbsent: true }).map((r) => r.nama);
    expect(out).toEqual(["andi saputra", "Budi Santoso", "Gilang (tanpa roster)", "Zaki Ramadhan", "Eko Prasetyo"]);
  });

  it("parseStudentOrderMode default ke absen", () => {
    expect(parseStudentOrderMode("nama")).toBe("nama");
    expect(parseStudentOrderMode("nilai")).toBe("nilai");
    expect(parseStudentOrderMode("aneh")).toBe("absen");
    expect(parseStudentOrderMode(null)).toBe("absen");
  });
});
