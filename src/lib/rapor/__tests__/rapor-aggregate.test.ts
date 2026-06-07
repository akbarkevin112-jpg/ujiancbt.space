import { describe, it, expect } from "vitest";
import {
  predikatFromAvg,
  groupKeasramaan,
  sumAbsensi,
  type NonakademikRef,
  type PenilaianRow,
  type AbsensiRow,
} from "../rapor-aggregate";

describe("predikatFromAvg", () => {
  it("ambang A/B/C/D", () => {
    expect(predikatFromAvg(100)).toBe("A");
    expect(predikatFromAvg(90)).toBe("A");
    expect(predikatFromAvg(89.9)).toBe("B");
    expect(predikatFromAvg(80)).toBe("B");
    expect(predikatFromAvg(79)).toBe("C");
    expect(predikatFromAvg(70)).toBe("C");
    expect(predikatFromAvg(69)).toBe("D");
    expect(predikatFromAvg(0)).toBe("D");
  });
});

describe("groupKeasramaan", () => {
  const refs: NonakademikRef[] = [
    // sengaja Bahasa Asing dulu, UPPERCASE → uji normalisasi + reorder
    { id: 1, grup: "BAHASA ASING", detail: "Kemampuan memperkenalkan diri" },
    { id: 2, grup: "BAHASA ASING", detail: "Memiliki hafalan kosa kata" },
    { id: 3, grup: "PERILAKU HIDUP BERSIH DAN SEHAT (PHBS)", detail: "Gosok gigi 2 kali sehari" },
    { id: 4, grup: "PERILAKU HIDUP BERSIH DAN SEHAT (PHBS)", detail: "Mandi 2 kali sehari" },
  ];
  const rows: PenilaianRow[] = [
    { ref_id: 1, nilai: "90", deskripsi: "Sangat Baik memperkenalkan diri" },
    { ref_id: 2, nilai: "80", deskripsi: "Baik kosa kata" },
    { ref_id: 3, nilai: "70", deskripsi: "Cukup gosok gigi" },
    { ref_id: 4, nilai: "72", deskripsi: "" },
  ];

  it("urut sesuai KEASRAMAAN_INDIKATOR & nama Title Case", () => {
    const g = groupKeasramaan(rows, refs);
    expect(g.map((x) => x.grup)).toEqual([
      "Perilaku Hidup Bersih dan Sehat (PHBS)",
      "Bahasa Asing",
    ]);
  });

  it("predikat dari rata-rata + bullets dari deskripsi terisi", () => {
    const g = groupKeasramaan(rows, refs);
    const phbs = g.find((x) => x.grup.includes("PHBS"))!;
    const basing = g.find((x) => x.grup === "Bahasa Asing")!;
    expect(phbs.predikat).toBe("C"); // (70+72)/2 = 71
    expect(phbs.subIndikator).toEqual(["Gosok gigi 2 kali sehari", "Mandi 2 kali sehari"]);
    expect(phbs.bullets).toEqual(["Cukup gosok gigi"]); // ref4 tanpa deskripsi
    expect(basing.predikat).toBe("B"); // (90+80)/2 = 85
    expect(basing.bullets).toHaveLength(2);
  });

  it("kelompok tanpa data tidak ditampilkan", () => {
    const g = groupKeasramaan([], refs);
    expect(g).toEqual([]);
  });
});

describe("sumAbsensi", () => {
  it("jumlahkan per jenis sepanjang bulan, urut Alpa/Hadir/Ijin/Sakit", () => {
    const rows: AbsensiRow[] = [
      { hadir: 20, alpa: 1, ijin: 0, sakit: 0, hadir_keterangan: "Aktif", alpa_keterangan: "Tanpa keterangan" },
      { hadir: 18, alpa: 0, ijin: 1, sakit: 2, ijin_keterangan: "Izin keluarga" },
    ];
    const out = sumAbsensi(rows);
    expect(out.map((x) => x.jenis)).toEqual(["Alpa", "Hadir", "Ijin", "Sakit"]);
    expect(out.find((x) => x.jenis === "Hadir")!.jumlah).toBe(38);
    expect(out.find((x) => x.jenis === "Alpa")!.jumlah).toBe(1);
    expect(out.find((x) => x.jenis === "Sakit")!.jumlah).toBe(2);
    expect(out.find((x) => x.jenis === "Hadir")!.keterangan).toBe("Aktif");
    expect(out.find((x) => x.jenis === "Ijin")!.keterangan).toBe("Izin keluarga");
  });
});
