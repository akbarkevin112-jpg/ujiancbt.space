// Model render bersama untuk PDF rapor (akademik & keasramaan).
// Murni: memetakan baris DB (hasil impor penilaian) → bentuk siap-render.
// Diuji terpisah dari I/O (rapor-render.test.ts + rapor-aggregate.test.ts).

import {
  groupKeasramaan,
  sumAbsensi,
  type KeasramaanKelompok,
  type KehadiranLine,
  type AbsensiRow,
} from "@/lib/rapor/rapor-aggregate";
import type {
  RaporSchoolProfile,
  RaporStudentProfile,
  RaporEntry,
  RaporNilai,
  PenilaianReferences,
  PenilaianRow,
} from "@/types";

export type RaporReportType = "akademik" | "keasramaan";

/** Baris aktivitas (kokurikuler/ekstrakurikuler): Nama | Nilai(predikat) | Keterangan. */
export interface AktivitasLine {
  no: number;
  nama: string;
  nilai: string;
  keterangan: string;
}

/** Baris prestasi: Bidang | Tingkat | Keterangan/Uraian. */
export interface PrestasiLine {
  no: number;
  nama: string;
  tingkat: string;
  keterangan: string;
}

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
    tanggal_lahir: string;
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
    kehadiran: KehadiranLine[];
    kokurikuler: AktivitasLine[];
    ekstrakurikuler: AktivitasLine[];
    prestasi: PrestasiLine[];
    keputusan: string;
    catatan_tambahan: string;
    catatan_wali_kelas: string;
    wali_kelas_nama: string;
  };
  keasramaan: {
    kelompok: KeasramaanKelompok[];
    catatan: string;
    wali_asuh_nama: string;
    wali_asrama_nama: string;
  };
  generatedAt: string;
}

const str = (v: unknown): string => (v == null ? "" : String(v).trim());

/** Status & catatan keputusan kenaikan (dari rapor_keputusan hasil impor). */
export interface KeputusanInput {
  status_kenaikan?: string | null;
  catatan_wali_kelas?: string | null;
  catatan_tambahan?: string | null;
}

/** Dataset penilaian hasil impor untuk satu siswa. */
export interface RaporPenilaianInput {
  akademik: PenilaianRow[];
  nonakademik: PenilaianRow[];
  kokuri: PenilaianRow[];
  ekskul: PenilaianRow[];
  prestasi: PenilaianRow[];
  absensi: AbsensiRow[];
  keputusan: KeputusanInput | null;
}

export function emptyPenilaian(): RaporPenilaianInput {
  return { akademik: [], nonakademik: [], kokuri: [], ekskul: [], prestasi: [], absensi: [], keputusan: null };
}

export interface BuildRaporModelInput {
  reportType: RaporReportType;
  schoolName: string;
  schoolLogo?: string;
  schoolProfile: RaporSchoolProfile | null;
  roster: { nama: string; kelas: string };
  profile: RaporStudentProfile | null;
  /** Untuk field yang TIDAK ada di template impor: nama wali kelas/asuh/asrama, catatan asrama. */
  entry: RaporEntry | null;
  penilaian: RaporPenilaianInput;
  refs: PenilaianReferences;
  semester: string;
  generatedAt?: string;
}

/** Petakan baris DB (impor penilaian) menjadi RaporModel siap-render. */
export function buildRaporModel(input: BuildRaporModelInput): RaporModel {
  const { schoolProfile: sp, profile: p, entry: e, roster, penilaian: pen, refs } = input;

  const nameOf = (items: { id: number; nama: string }[]) => new Map(items.map((r) => [r.id, r.nama]));
  const mapelName = nameOf(refs.mapel);
  const kokuriName = nameOf(refs.kokuri);
  const ekskulName = nameOf(refs.ekskul);
  const predikatName = nameOf(refs.predikat);
  const prestasiName = nameOf(refs.prestasiJenis);
  const tingkatName = nameOf(refs.prestasiTingkat);

  // Nilai akademik per mapel (urut ref_id mapel; hanya yang terisi).
  const nilai: RaporNilai[] = [...pen.akademik]
    .filter((r) => r.ref_id != null && (str(r.nilai) || str(r.deskripsi)))
    .sort((a, b) => (a.ref_id ?? 0) - (b.ref_id ?? 0))
    .map((r) => ({ mapel: mapelName.get(r.ref_id as number) ?? "", nilai: str(r.nilai), deskripsi: str(r.deskripsi) }))
    .filter((n) => n.mapel);

  const aktivitas = (rows: PenilaianRow[], names: Map<number, string>): AktivitasLine[] =>
    rows
      .filter((r) => r.ref_id != null)
      .map((r, i) => ({
        no: i + 1,
        nama: names.get(r.ref_id as number) ?? "—",
        nilai: r.predikat_id != null ? predikatName.get(r.predikat_id) ?? "" : "",
        keterangan: str(r.keterangan),
      }));

  const prestasi: PrestasiLine[] = pen.prestasi
    .filter((r) => r.ref_id != null)
    .map((r, i) => ({
      no: i + 1,
      nama: prestasiName.get(r.ref_id as number) ?? "—",
      tingkat: r.tingkat_id != null ? tingkatName.get(r.tingkat_id) ?? "" : "",
      keterangan: str(r.keterangan),
    }));

  const k = pen.keputusan;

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
      nilai,
      kehadiran: sumAbsensi(pen.absensi),
      kokurikuler: aktivitas(pen.kokuri, kokuriName),
      ekstrakurikuler: aktivitas(pen.ekskul, ekskulName),
      prestasi,
      // Keputusan & catatan dari impor (rapor_keputusan); fallback ke entry manual.
      keputusan: str(k?.status_kenaikan) || str(e?.akademik_keputusan),
      catatan_tambahan: str(k?.catatan_tambahan) || str(e?.akademik_catatan_tambahan),
      catatan_wali_kelas: str(k?.catatan_wali_kelas) || str(e?.akademik_catatan_wali_kelas),
      wali_kelas_nama: str(e?.wali_kelas_nama),
    },
    keasramaan: {
      kelompok: groupKeasramaan(pen.nonakademik, refs.nonakademik),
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
  return d.toLocaleDateString("id-ID", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
}
