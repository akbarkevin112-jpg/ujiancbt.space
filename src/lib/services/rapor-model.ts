// Model render bersama untuk PDF rapor (akademik & keasramaan).
// Murni: memetakan baris DB → bentuk siap-render. Diuji terpisah dari I/O.

import { KEASRAMAAN_INDIKATOR } from "@/lib/rapor/constants";
import type {
  RaporSchoolProfile,
  RaporStudentProfile,
  RaporEntry,
  RaporIndikatorNilai,
  RaporNilai,
} from "@/types";

export type RaporReportType = "akademik" | "keasramaan";

export interface RaporModel {
  reportType: RaporReportType;
  school: {
    nama: string;
    logo: string;
    npsn: string;
    alamat: string;
    kode_pos: string;
    desa_kelurahan: string;
    kecamatan: string;
    kabupaten_kota: string;
    provinsi: string;
    website: string;
    email: string;
    kepala_sekolah_nama: string;
    kepala_sekolah_nip: string;
  };
  student: {
    nama: string;
    kelas: string;
    nisn: string;
    tempat_lahir: string;
    tanggal_lahir: string; // ISO atau ""
    jenis_kelamin: string;
    agama: string;
    status_keluarga: string;
    anak_ke: string;
    alamat: string;
    no_telp: string;
    diterima_kelas: string;
    diterima_tanggal: string;
    ayah_nama: string;
    ibu_nama: string;
    alamat_ortu: string;
    telp_ortu: string;
    ayah_pekerjaan: string;
    ibu_pekerjaan: string;
    wali_nama: string;
    wali_alamat: string;
    wali_telp: string;
    wali_pekerjaan: string;
    foto_url: string;
  };
  semester: string;
  akademik: {
    nilai: RaporNilai[];
    keputusan: string;
    catatan_tambahan: string;
    catatan_wali_kelas: string;
    wali_kelas_nama: string;
  };
  keasramaan: {
    indikator: RaporIndikatorNilai[];
    catatan: string;
    wali_asuh_nama: string;
    wali_asrama_nama: string;
  };
  generatedAt: string; // ISO
}

const str = (v: unknown): string => (v == null ? "" : String(v).trim());

export interface BuildRaporModelInput {
  reportType: RaporReportType;
  schoolName: string;
  /** Logo sekolah sebagai data URI / URL (opsional). */
  schoolLogo?: string;
  schoolProfile: RaporSchoolProfile | null;
  roster: { nama: string; kelas: string };
  profile: RaporStudentProfile | null;
  entry: RaporEntry | null;
  semester: string;
  generatedAt?: string;
}

/** Petakan baris DB menjadi RaporModel siap-render. */
export function buildRaporModel(input: BuildRaporModelInput): RaporModel {
  const { schoolProfile: sp, profile: p, entry: e, roster } = input;

  // Indikator keasramaan: selalu 11 indikator tetap (urut), isi nilai tersimpan.
  const savedInd = new Map((e?.keasramaan_indikator ?? []).map((i) => [i.indikator, i]));
  const indikator: RaporIndikatorNilai[] = KEASRAMAAN_INDIKATOR.map((name) => ({
    indikator: name,
    predikat: savedInd.get(name)?.predikat ?? "",
    deskripsi: savedInd.get(name)?.deskripsi ?? "",
  }));

  return {
    reportType: input.reportType,
    school: {
      nama: str(input.schoolName),
      logo: str(input.schoolLogo),
      npsn: str(sp?.npsn),
      alamat: str(sp?.alamat),
      kode_pos: str(sp?.kode_pos),
      desa_kelurahan: str(sp?.desa_kelurahan),
      kecamatan: str(sp?.kecamatan),
      kabupaten_kota: str(sp?.kabupaten_kota),
      provinsi: str(sp?.provinsi),
      website: str(sp?.website),
      email: str(sp?.email),
      kepala_sekolah_nama: str(sp?.kepala_sekolah_nama),
      kepala_sekolah_nip: str(sp?.kepala_sekolah_nip),
    },
    student: {
      nama: str(roster.nama),
      kelas: str(roster.kelas),
      nisn: str(p?.nisn),
      tempat_lahir: str(p?.tempat_lahir),
      tanggal_lahir: str(p?.tanggal_lahir),
      jenis_kelamin: str(p?.jenis_kelamin),
      agama: str(p?.agama),
      status_keluarga: str(p?.status_keluarga),
      anak_ke: str(p?.anak_ke),
      alamat: str(p?.alamat),
      no_telp: str(p?.no_telp),
      diterima_kelas: str(p?.diterima_kelas),
      diterima_tanggal: str(p?.diterima_tanggal),
      ayah_nama: str(p?.ayah_nama),
      ibu_nama: str(p?.ibu_nama),
      alamat_ortu: str(p?.alamat_ortu),
      telp_ortu: str(p?.telp_ortu),
      ayah_pekerjaan: str(p?.ayah_pekerjaan),
      ibu_pekerjaan: str(p?.ibu_pekerjaan),
      wali_nama: str(p?.wali_nama),
      wali_alamat: str(p?.wali_alamat),
      wali_telp: str(p?.wali_telp),
      wali_pekerjaan: str(p?.wali_pekerjaan),
      foto_url: str(p?.foto_url),
    },
    semester: str(input.semester),
    akademik: {
      nilai: (e?.akademik_nilai ?? []).map((n) => ({
        mapel: str(n.mapel),
        nilai: str(n.nilai),
        deskripsi: str(n.deskripsi),
      })),
      keputusan: str(e?.akademik_keputusan),
      catatan_tambahan: str(e?.akademik_catatan_tambahan),
      catatan_wali_kelas: str(e?.akademik_catatan_wali_kelas),
      wali_kelas_nama: str(e?.wali_kelas_nama),
    },
    keasramaan: {
      indikator,
      catatan: str(e?.keasramaan_catatan),
      wali_asuh_nama: str(e?.wali_asuh_nama),
      wali_asrama_nama: str(e?.wali_asrama_nama),
    },
    generatedAt: input.generatedAt ?? new Date().toISOString(),
  };
}

/** Format ISO date → "2 Januari 2009" (tanpa pergeseran zona waktu). */
export function formatTanggalIndo(iso: string): string {
  if (!iso) return "-";
  const d = new Date(iso.length <= 10 ? `${iso}T00:00:00Z` : iso);
  if (Number.isNaN(d.getTime())) return "-";
  return d.toLocaleDateString("id-ID", {
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  });
}
