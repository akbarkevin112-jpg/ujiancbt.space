import { describe, it, expect } from "vitest";
import { buildPenilaianTemplate, buildPenilaianData, templateHeaders } from "../penilaian-excel";
import type { PenilaianReferences } from "@/types";

const refs: PenilaianReferences = {
  mapel: [{ id: 1, nama: "Matematika" }, { id: 2, nama: "Bahasa Indonesia" }],
  nonakademik: [{ id: 1, grup: "KETAATAN IBADAH", detail: "Konsistensi beribadah" }],
  kokuri: [{ id: 1, nama: "Hidroponik" }],
  ekskul: [{ id: 1, nama: "Pramuka" }],
  predikat: [{ id: 1, nama: "Sangat Baik" }],
  prestasiJenis: [{ id: 1, nama: "Sains" }],
  prestasiTingkat: [{ id: 1, nama: "Sekolah" }],
};

describe("templateHeaders", () => {
  it("wide: mengembangkan kolom <id>_nilai/<id>_deskripsi per item", () => {
    expect(templateHeaders("akademik", refs)).toEqual([
      "nisn", "nik", "nama_siswa", "1_nilai", "1_deskripsi", "2_nilai", "2_deskripsi",
    ]);
  });
  it("rows: kolom id + predikat + keterangan sesuai config", () => {
    expect(templateHeaders("ekskul", refs)).toEqual(["nisn", "nik", "nama_siswa", "id_ekskul", "id_predikat", "keterangan"]);
    expect(templateHeaders("kokuri", refs)).toEqual(["nisn", "nik", "nama_siswa", "id_kokuri", "id_predikat"]);
    expect(templateHeaders("prestasi", refs)).toEqual(["nisn", "nik", "nama_siswa", "id_prestasi", "id_tingkat", "keterangan"]);
  });
  it("absensi & keputusan kolom tetap", () => {
    expect(templateHeaders("absensi", refs)[3]).toBe("id_bulan");
    expect(templateHeaders("keputusan", refs)).toContain("status_kenaikan");
  });
});

describe("build workbooks", () => {
  it("template = xlsx valid (header PK)", async () => {
    const buf = await buildPenilaianTemplate("akademik", refs);
    expect(buf.subarray(0, 2).toString("latin1")).toBe("PK");
    expect(buf.length).toBeGreaterThan(500);
  });
  it("data wide = xlsx valid", async () => {
    const buf = await buildPenilaianData(
      "akademik", refs,
      [{ roster_id: "r1", nama: "Budi", nisn: "123" }],
      [{ roster_id: "r1", ref_id: 1, nilai: "90", deskripsi: "bagus" }]
    );
    expect(buf.subarray(0, 2).toString("latin1")).toBe("PK");
  });
  it("data rows = xlsx valid", async () => {
    const buf = await buildPenilaianData(
      "ekskul", refs,
      [{ roster_id: "r1", nama: "Budi", nisn: "123" }],
      [{ roster_id: "r1", ref_id: 1, predikat_id: 1, keterangan: "rajin" }]
    );
    expect(buf.subarray(0, 2).toString("latin1")).toBe("PK");
  });
});
