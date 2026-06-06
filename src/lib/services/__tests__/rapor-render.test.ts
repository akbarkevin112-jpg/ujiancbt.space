import { describe, it, expect } from "vitest";
import { buildRaporModel, formatTanggalIndo, type BuildRaporModelInput } from "../rapor-model";
import { generateRaporAkademikBuffer, generateRaporKeasramaanBuffer } from "../rapor-pdf-service";
import { KEASRAMAAN_INDIKATOR } from "@/lib/rapor/constants";
import type { RaporSchoolProfile, RaporStudentProfile, RaporEntry } from "@/types";

const school: RaporSchoolProfile = {
  institution_id: "inst-1",
  npsn: "70055428",
  alamat: "Jl. Panorama 1, Kayuambon",
  kode_pos: "40391",
  desa_kelurahan: "Kayuambon",
  kecamatan: "Lembang",
  kabupaten_kota: "KAB. BANDUNG BARAT",
  provinsi: "JAWA BARAT",
  website: null,
  email: null,
  kepala_sekolah_nama: "ARMAN TIRTAJAYA",
  kepala_sekolah_nip: "197307212009021001",
};

const profile: RaporStudentProfile = {
  id: "p1",
  institution_id: "inst-1",
  roster_id: "r1",
  nisn: "0096421253",
  tempat_lahir: "BANDUNG",
  tanggal_lahir: "2009-01-02",
  jenis_kelamin: "Laki-laki",
  agama: "Islam",
  status_keluarga: null,
  anak_ke: "4",
  alamat: "KP. CIBODAS",
  no_telp: null,
  diterima_kelas: null,
  diterima_tanggal: null,
  ayah_nama: "ACEP SURAHMAN",
  ibu_nama: "AAN MULYATI",
  alamat_ortu: "KP. CIBODAS",
  telp_ortu: null,
  ayah_pekerjaan: "Pekerja bebas pertanian",
  ibu_pekerjaan: "mengurus rumah tangga",
  wali_nama: "ACEP SURAHMAN",
  wali_alamat: null,
  wali_telp: null,
  wali_pekerjaan: null,
  foto_url: null,
};

const entry: RaporEntry = {
  id: "e1",
  institution_id: "inst-1",
  roster_id: "r1",
  semester: "Genap 2025/2026",
  akademik_nilai: [
    { mapel: "Bahasa Indonesia", nilai: "85", deskripsi: "Sangat baik dalam menulis." },
    { mapel: "Matematika", nilai: "78", deskripsi: "" },
  ],
  akademik_keputusan: "Naik ke kelas XI",
  akademik_catatan_tambahan: "Pertahankan prestasi.",
  akademik_catatan_wali_kelas: "Anak yang rajin.",
  wali_kelas_nama: "Ibu Sari",
  keasramaan_indikator: [{ indikator: "Kedisiplinan", predikat: "A", deskripsi: "Selalu tepat waktu." }],
  keasramaan_catatan: "Aktif di asrama.",
  wali_asuh_nama: "Pak Budi",
  wali_asrama_nama: "Pak Joko",
};

function input(over: Partial<BuildRaporModelInput> = {}): BuildRaporModelInput {
  return {
    reportType: "akademik",
    schoolName: "Sekolah Rakyat Menengah Atas 14 Bandung Barat",
    schoolProfile: school,
    roster: { nama: "ABDUL LATIP MUHAMAD FAUZAN", kelas: "X-1" },
    profile,
    entry,
    semester: "Genap 2025/2026",
    generatedAt: "2026-06-06T08:00:00Z",
    ...over,
  };
}

describe("buildRaporModel", () => {
  it("memetakan field & selalu menghasilkan 11 indikator urut", () => {
    const m = buildRaporModel(input());
    expect(m.student.nama).toBe("ABDUL LATIP MUHAMAD FAUZAN");
    expect(m.school.npsn).toBe("70055428");
    expect(m.akademik.keputusan).toBe("Naik ke kelas XI");
    expect(m.keasramaan.indikator).toHaveLength(KEASRAMAAN_INDIKATOR.length);
    expect(m.keasramaan.indikator[0].indikator).toBe(KEASRAMAAN_INDIKATOR[0]);
    // Predikat tersimpan ditempatkan pada indikator yang benar.
    const disiplin = m.keasramaan.indikator.find((i) => i.indikator === "Kedisiplinan");
    expect(disiplin?.predikat).toBe("A");
    // Nilai per mapel ikut terpetakan.
    expect(m.akademik.nilai).toHaveLength(2);
    expect(m.akademik.nilai[0]).toMatchObject({ mapel: "Bahasa Indonesia", nilai: "85" });
  });

  it("tahan terhadap profil/entry kosong", () => {
    const m = buildRaporModel(input({ profile: null, entry: null }));
    expect(m.student.nisn).toBe("");
    expect(m.keasramaan.indikator).toHaveLength(KEASRAMAAN_INDIKATOR.length);
    expect(m.keasramaan.indikator.every((i) => i.predikat === "")).toBe(true);
  });
});

describe("formatTanggalIndo", () => {
  it("memformat tanggal Indonesia tanpa geser zona waktu", () => {
    expect(formatTanggalIndo("2009-01-02")).toBe("2 Januari 2009");
  });
  it("mengembalikan '-' untuk input kosong/invalid", () => {
    expect(formatTanggalIndo("")).toBe("-");
    expect(formatTanggalIndo("bukan-tanggal")).toBe("-");
  });
});

describe("rapor PDF renderers", () => {
  it("menghasilkan PDF Akademik yang valid", async () => {
    const m = buildRaporModel(input({ reportType: "akademik" }));
    const buf = await generateRaporAkademikBuffer([m]);
    expect(buf.length).toBeGreaterThan(800);
    expect(buf.subarray(0, 4).toString("latin1")).toBe("%PDF");
  });

  it("menghasilkan PDF Keasramaan yang valid (batch 2 siswa)", async () => {
    const m1 = buildRaporModel(input({ reportType: "keasramaan" }));
    const m2 = buildRaporModel(
      input({ reportType: "keasramaan", roster: { nama: "Siswa Dua", kelas: "X-1" } })
    );
    const buf = await generateRaporKeasramaanBuffer([m1, m2]);
    expect(buf.length).toBeGreaterThan(800);
    expect(buf.subarray(0, 4).toString("latin1")).toBe("%PDF");
  });

  it("aman saat data kosong", async () => {
    const m = buildRaporModel(input({ profile: null, entry: null, schoolProfile: null }));
    const buf = await generateRaporAkademikBuffer([m]);
    expect(buf.subarray(0, 4).toString("latin1")).toBe("%PDF");
  });
});
