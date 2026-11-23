/**
 * Urutan siswa untuk rekap/ekspor nilai — fungsi murni (tanpa DB).
 *
 * - "absen": per kelas, urut nomor absen dari Roster. Peserta yang namanya tidak
 *   ada di roster ditaruh di akhir kelasnya (urut nama).
 * - "nama":  per kelas, urut nama A–Z.
 * - "nilai": nilai tertinggi dulu (per kelas, atau keseluruhan bila
 *   `groupByClass: false`). Siswa yang tidak ikut ditaruh paling akhir.
 *
 * `includeAbsent`: siswa roster yang TIDAK ikut ujian ikut dicantumkan
 * (result = null) — hanya untuk kelas yang punya minimal satu peserta, karena
 * ujian tidak menyimpan kelas sasarannya.
 */
import { normalizeRosterName } from "@/lib/roster";

export type StudentOrderMode = "absen" | "nama" | "nilai";

export const STUDENT_ORDER_LABELS: Record<StudentOrderMode, string> = {
  absen: "Nomor absen",
  nama: "Nama A–Z",
  nilai: "Nilai tertinggi",
};

export function parseStudentOrderMode(value: string | null | undefined): StudentOrderMode {
  return value === "nama" || value === "nilai" ? value : "absen";
}

export interface RosterEntry {
  kelas: string;
  nama: string;
  no_absen: number | null;
}

export interface OrderableResult {
  nama: string;
  kelas: string;
  score: number | null;
}

export interface OrderedStudent<T> {
  kelas: string;
  nama: string;
  /** Nomor absen dari roster; null bila nama tidak ada di roster. */
  noAbsen: number | null;
  /** null = ada di roster tetapi tidak ikut ujian. */
  result: T | null;
}

const collator = new Intl.Collator("id-ID", { numeric: true, sensitivity: "base" });

const classKey = (kelas: string) => normalizeRosterName(kelas ?? "");
const studentKey = (kelas: string, nama: string) => `${classKey(kelas)}|${normalizeRosterName(nama ?? "")}`;

/**
 * Nomor absen efektif per entri roster. Nomor kosong (roster lama sebelum ada
 * nomor absen) diberi nomor setelah nomor terbesar di kelasnya, urut nama.
 */
function effectiveRoster(roster: RosterEntry[]) {
  const byClass = new Map<string, RosterEntry[]>();
  for (const entry of roster) {
    if (!entry?.nama?.trim()) continue;
    const list = byClass.get(classKey(entry.kelas)) ?? [];
    list.push(entry);
    byClass.set(classKey(entry.kelas), list);
  }

  const byStudent = new Map<string, { kelas: string; nama: string; noAbsen: number }>();
  for (const entries of byClass.values()) {
    const numbered = entries.filter((e) => typeof e.no_absen === "number" && Number.isFinite(e.no_absen));
    let next = numbered.reduce((max, e) => Math.max(max, e.no_absen as number), 0);
    const sorted = [...entries].sort(
      (a, b) =>
        (a.no_absen ?? Number.POSITIVE_INFINITY) - (b.no_absen ?? Number.POSITIVE_INFINITY) ||
        collator.compare(a.nama, b.nama)
    );
    for (const entry of sorted) {
      const key = studentKey(entry.kelas, entry.nama);
      if (byStudent.has(key)) continue;
      const noAbsen = typeof entry.no_absen === "number" && Number.isFinite(entry.no_absen) ? entry.no_absen : ++next;
      byStudent.set(key, { kelas: entry.kelas, nama: entry.nama, noAbsen });
    }
  }
  return byStudent;
}

export function orderStudents<T extends OrderableResult>(
  results: T[],
  roster: RosterEntry[],
  mode: StudentOrderMode,
  options: { includeAbsent?: boolean; groupByClass?: boolean } = {}
): OrderedStudent<T>[] {
  const { includeAbsent = false, groupByClass = true } = options;
  const rosterByStudent = effectiveRoster(roster);

  const rows: OrderedStudent<T>[] = [];
  const matched = new Set<string>();
  const participantClasses = new Set<string>();

  for (const result of results) {
    const key = studentKey(result.kelas, result.nama);
    const entry = rosterByStudent.get(key);
    if (entry) matched.add(key);
    participantClasses.add(classKey(result.kelas));
    rows.push({ kelas: result.kelas, nama: result.nama, noAbsen: entry?.noAbsen ?? null, result });
  }

  if (includeAbsent) {
    for (const [key, entry] of rosterByStudent) {
      if (matched.has(key) || !participantClasses.has(classKey(entry.kelas))) continue;
      rows.push({ kelas: entry.kelas, nama: entry.nama, noAbsen: entry.noAbsen, result: null });
    }
  }

  const byName = (a: OrderedStudent<T>, b: OrderedStudent<T>) => collator.compare(a.nama, b.nama);
  const byAbsen = (a: OrderedStudent<T>, b: OrderedStudent<T>) =>
    (a.noAbsen ?? Number.POSITIVE_INFINITY) - (b.noAbsen ?? Number.POSITIVE_INFINITY);
  const scoreOf = (row: OrderedStudent<T>) =>
    row.result === null ? -2 : typeof row.result.score === "number" ? row.result.score : -1;

  const within = (a: OrderedStudent<T>, b: OrderedStudent<T>) => {
    if (mode === "nama") return byName(a, b) || byAbsen(a, b);
    if (mode === "nilai") return scoreOf(b) - scoreOf(a) || byAbsen(a, b) || byName(a, b);
    return byAbsen(a, b) || byName(a, b);
  };

  return rows.sort((a, b) => {
    if (groupByClass) {
      const cls = collator.compare(classKey(a.kelas) || "~", classKey(b.kelas) || "~");
      if (cls !== 0) return cls;
    }
    return within(a, b);
  });
}
