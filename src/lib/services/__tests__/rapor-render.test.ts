import { describe, it, expect } from "vitest";
import { buildRaporModel, formatTanggalIndo, emptyPenilaian, type BuildRaporModelInput } from "../rapor-model";
import { generateRaporAkademikBuffer, generateRaporKeasramaanBuffer } from "../rapor-pdf-service";
import type { RaporSchoolProfile, RaporStudentProfile, RaporEntry, PenilaianReferences, PenilaianRow } from "@/types";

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
  id: "p1", institution_id: "inst-1", roster_id: "r1", nisn: "0096421253",
  tempat_lahir: "BANDUNG", tanggal_lahir: "2009-01-02", jenis_kelamin: "Laki-laki", agama: "Islam",
  status_keluarga: null, anak_ke: "4", alamat: "KP. CIBODAS", no_telp: null,
  diterima_kelas: null, diterima_tanggal: null, ayah_nama: "ACEP SURAHMAN", ibu_nama: "AAN MULYATI",
  alamat_ortu: "KP. CIBODAS", telp_ortu: null, ayah_pekerjaan: "Pekerja bebas pertanian",
  ibu_pekerjaan: "mengurus rumah tangga", wali_nama: "ACEP SURAHMAN", wali_alamat: null,
  wali_telp: null, wali_pekerjaan: null, foto_url: null,
};

const entry: RaporEntry = {
  id: "e1", institution_id: "inst-1", roster_id: "r1", semester: "Genap 2025/2026",
  akademik_nilai: [], akademik_keputusan: null, akademik_catatan_tambahan: null,
  akademik_catatan_wali_kelas: null, wali_kelas_nama: "Ibu Sari",
  keasramaan_indikator: [], keasramaan_catatan: "Aktif di asrama.",
  wali_asuh_nama: "Pak Budi", wali_asrama_nama: "Pak Joko",
};

const refs: PenilaianReferences = {
  mapel: [{ id: 1, nama: "Bahasa Indonesia" }, { id: 2, nama: "Matematika" }],
  nonakademik: [
    { id: 1, grup: "Kedisiplinan", detail: "Kehadiran tepat waktu" },
    { id: 2, grup: "Kedisiplinan", detail: "Menaati tata tertib" },
  ],
  kokuri: [{ id: 1, nama: "Gaya Hidup Berkelanjutan" }],
  ekskul: [{ id: 1, nama: "Pramuka" }],
  predikat: [{ id: 1, nama: "Sangat Baik" }],
  prestasiJenis: [{ id: 1, nama: "Seni" }],
  prestasiTingkat: [{ id: 1, nama: "Sekolah" }],
};

const pr = (o: Partial<PenilaianRow>): PenilaianRow => ({
  id: "x", roster_id: "r1", kategori: "x", ref_id: null, nilai: null, deskripsi: null,
  predikat_id: null, tingkat_id: null, keterangan: null, ...o,
});

function penilaian() {
  return {
    akademik: [
      pr({ ref_id: 1, nilai: "85", deskripsi: "Sangat baik dalam menulis." }),
      pr({ ref_id: 2, nilai: "78", deskripsi: "" }),
    ],
    nonakademik: [
      pr({ ref_id: 1, nilai: "90", deskripsi: "Selalu tepat waktu" }),
      pr({ ref_id: 2, nilai: "90", deskripsi: "Patuh aturan" }),
    ],
    kokuri: [pr({ ref_id: 1, predikat_id: 1, keterangan: "Aktif & bertanggung jawab" })],
    ekskul: [pr({ ref_id: 1, predikat_id: 1, keterangan: "Bekerja sama" })],
    prestasi: [pr({ ref_id: 1, tingkat_id: 1, keterangan: "Juara 1 menyanyi" })],
    absensi: [{ hadir: 97, alpa: 1, ijin: 0, sakit: 0, hadir_keterangan: "Mengikuti KBM", alpa_keterangan: "Tanpa keterangan" }],
    keputusan: { status_kenaikan: "Naik ke kelas XI", catatan_wali_kelas: "Anak yang rajin.", catatan_tambahan: "Pertahankan prestasi." },
  };
}

function input(over: Partial<BuildRaporModelInput> = {}): BuildRaporModelInput {
  return {
    reportType: "akademik",
    schoolName: "Sekolah Rakyat Menengah Atas 14 Bandung Barat",
    schoolProfile: school,
    roster: { nama: "ABDUL LATIP MUHAMAD FAUZAN", kelas: "X-1" },
    profile,
    entry,
    penilaian: penilaian(),
    refs,
    semester: "Genap 2025/2026",
    generatedAt: "2026-06-06T08:00:00Z",
    ...over,
  };
}

describe("buildRaporModel (impor penilaian)", () => {
  it("memetakan nilai/aktivitas/keputusan dari data impor", () => {
    const m = buildRaporModel(input());
    expect(m.student.nama).toBe("ABDUL LATIP MUHAMAD FAUZAN");
    expect(m.school.npsn).toBe("70055428");
    expect(m.akademik.nilai).toHaveLength(2);
    expect(m.akademik.nilai[0]).toMatchObject({ mapel: "Bahasa Indonesia", nilai: "85" });
    expect(m.akademik.keputusan).toBe("Naik ke kelas XI");
    expect(m.akademik.kehadiran.find((x) => x.jenis === "Hadir")?.jumlah).toBe(97);
    expect(m.akademik.kokurikuler[0]).toMatchObject({ nama: "Gaya Hidup Berkelanjutan", nilai: "Sangat Baik" });
    expect(m.akademik.ekstrakurikuler[0].nama).toBe("Pramuka");
    expect(m.akademik.prestasi[0]).toMatchObject({ nama: "Seni", tingkat: "Sekolah" });
    expect(m.keasramaan.wali_asrama_nama).toBe("Pak Joko");
  });

  it("kelompok keasramaan: predikat dari rata-rata + sub-indikator", () => {
    const m = buildRaporModel(input({ reportType: "keasramaan" }));
    const disiplin = m.keasramaan.kelompok.find((g) => g.grup === "Kedisiplinan");
    expect(disiplin?.predikat).toBe("A"); // avg 90
    expect(disiplin?.subIndikator).toContain("Kehadiran tepat waktu");
    expect(disiplin?.bullets.length).toBeGreaterThan(0);
  });

  it("tahan data kosong", () => {
    const m = buildRaporModel(input({ profile: null, entry: null, penilaian: emptyPenilaian() }));
    expect(m.student.nisn).toBe("");
    expect(m.akademik.nilai).toEqual([]);
    expect(m.keasramaan.kelompok).toEqual([]);
    expect(m.akademik.kehadiran.every((x) => x.jumlah === 0)).toBe(true);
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
    const buf = await generateRaporAkademikBuffer([buildRaporModel(input({ reportType: "akademik" }))]);
    expect(buf.length).toBeGreaterThan(800);
    expect(buf.subarray(0, 4).toString("latin1")).toBe("%PDF");
  });

  it("menghasilkan PDF Keasramaan yang valid (batch 2 siswa)", async () => {
    const m1 = buildRaporModel(input({ reportType: "keasramaan" }));
    const m2 = buildRaporModel(input({ reportType: "keasramaan", roster: { nama: "Siswa Dua", kelas: "X-1" } }));
    const buf = await generateRaporKeasramaanBuffer([m1, m2]);
    expect(buf.length).toBeGreaterThan(800);
    expect(buf.subarray(0, 4).toString("latin1")).toBe("%PDF");
  });

  it("aman saat data kosong", async () => {
    const m = buildRaporModel(input({ profile: null, entry: null, schoolProfile: null, penilaian: emptyPenilaian() }));
    const buf = await generateRaporAkademikBuffer([m]);
    expect(buf.subarray(0, 4).toString("latin1")).toBe("%PDF");
  });
});
