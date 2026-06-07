// Agregasi murni untuk render PDF rapor dari data hasil impor penilaian.
// Tanpa I/O → mudah diuji. Dipakai builder model (rapor-model.ts).

import { KEASRAMAAN_INDIKATOR, type Predikat } from "./constants";

/** Predikat dari rata-rata nilai: A 90–100, B 80–89, C 70–79, D <70. */
export function predikatFromAvg(avg: number): Predikat {
  if (avg >= 90) return "A";
  if (avg >= 80) return "B";
  if (avg >= 70) return "C";
  return "D";
}

const norm = (s: string) => s.trim().toUpperCase().replace(/\s+/g, " ");

// ── Keasramaan (non-akademik): kelompokkan sub-indikator per grup ───────────

export interface NonakademikRef {
  id: number;
  grup: string;
  detail: string;
}

/** Baris penilaian generik (rapor_penilaian). nilai/deskripsi sbg string. */
export interface PenilaianRow {
  ref_id: number | null;
  nilai?: string | null;
  deskripsi?: string | null;
  predikat_id?: number | null;
  tingkat_id?: number | null;
  keterangan?: string | null;
}

export interface KeasramaanKelompok {
  grup: string;
  predikat: Predikat | "";
  subIndikator: string[];
  bullets: string[];
}

/**
 * Bangun kelompok indikator keasramaan dari baris non-akademik + referensi.
 * - Urutan & penamaan grup mengikuti KEASRAMAAN_INDIKATOR (Title Case); grup tak
 *   dikenal ditaruh di akhir memakai nama dari referensi.
 * - subIndikator = semua `detail` dalam grup (urut referensi).
 * - predikat = predikatFromAvg(rata-rata nilai yang terisi); "" bila tak ada nilai.
 * - bullets = deskripsi tiap sub-indikator yang terisi.
 * Hanya kelompok yang punya data (predikat atau bullets) yang dikembalikan.
 */
export function groupKeasramaan(rows: PenilaianRow[], refs: NonakademikRef[]): KeasramaanKelompok[] {
  const displayByNorm = new Map(KEASRAMAAN_INDIKATOR.map((n) => [norm(n), n]));
  const orderByNorm = new Map(KEASRAMAAN_INDIKATOR.map((n, i) => [norm(n), i]));
  const rowByRef = new Map<number, PenilaianRow>();
  for (const r of rows) if (r.ref_id != null) rowByRef.set(r.ref_id, r);

  interface Acc {
    grupNorm: string;
    display: string;
    firstSeen: number;
    subs: { detail: string; nilai: number | null; deskripsi: string }[];
  }
  const byGrup = new Map<string, Acc>();
  let seen = 0;
  for (const ref of refs) {
    const gn = norm(ref.grup);
    let acc = byGrup.get(gn);
    if (!acc) {
      acc = { grupNorm: gn, display: displayByNorm.get(gn) ?? ref.grup, firstSeen: seen++, subs: [] };
      byGrup.set(gn, acc);
    }
    const row = rowByRef.get(ref.id);
    const nNum = row?.nilai != null && String(row.nilai).trim() !== "" ? Number(row.nilai) : null;
    acc.subs.push({
      detail: ref.detail,
      nilai: Number.isFinite(nNum as number) ? (nNum as number) : null,
      deskripsi: (row?.deskripsi ?? "").trim(),
    });
  }

  const groups = Array.from(byGrup.values()).map((acc) => {
    const nilai = acc.subs.map((s) => s.nilai).filter((n): n is number => n != null);
    const avg = nilai.length ? nilai.reduce((a, b) => a + b, 0) / nilai.length : NaN;
    const kel: KeasramaanKelompok = {
      grup: acc.display,
      predikat: Number.isFinite(avg) ? predikatFromAvg(avg) : "",
      subIndikator: acc.subs.map((s) => s.detail),
      bullets: acc.subs.map((s) => s.deskripsi).filter((d) => d.length > 0),
    };
    const ord = orderByNorm.has(acc.grupNorm) ? (orderByNorm.get(acc.grupNorm) as number) : 1000 + acc.firstSeen;
    return { kel, ord };
  });

  return groups
    .sort((a, b) => a.ord - b.ord)
    .map((g) => g.kel)
    .filter((k) => k.predikat !== "" || k.bullets.length > 0);
}

// ── Kehadiran (absensi): jumlahkan per jenis sepanjang semester ─────────────

export interface AbsensiRow {
  hadir?: number | null;
  hadir_keterangan?: string | null;
  ijin?: number | null;
  ijin_keterangan?: string | null;
  sakit?: number | null;
  sakit_keterangan?: string | null;
  alpa?: number | null;
  alpa_keterangan?: string | null;
}

export interface KehadiranLine {
  jenis: string;
  jumlah: number;
  keterangan: string;
}

/** Jumlahkan kehadiran per jenis (urut: Alpa, Hadir, Ijin, Sakit — sesuai contoh). */
export function sumAbsensi(rows: AbsensiRow[]): KehadiranLine[] {
  const acc: Record<string, { jumlah: number; keterangan: string }> = {
    Alpa: { jumlah: 0, keterangan: "" },
    Hadir: { jumlah: 0, keterangan: "" },
    Ijin: { jumlah: 0, keterangan: "" },
    Sakit: { jumlah: 0, keterangan: "" },
  };
  const add = (jenis: string, n: number | null | undefined, ket: string | null | undefined) => {
    acc[jenis].jumlah += Number(n) || 0;
    if (!acc[jenis].keterangan && ket && ket.trim()) acc[jenis].keterangan = ket.trim();
  };
  for (const r of rows) {
    add("Alpa", r.alpa, r.alpa_keterangan);
    add("Hadir", r.hadir, r.hadir_keterangan);
    add("Ijin", r.ijin, r.ijin_keterangan);
    add("Sakit", r.sakit, r.sakit_keterangan);
  }
  return ["Alpa", "Hadir", "Ijin", "Sakit"].map((jenis) => ({
    jenis,
    jumlah: acc[jenis].jumlah,
    keterangan: acc[jenis].keterangan,
  }));
}
