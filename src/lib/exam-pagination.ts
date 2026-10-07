/**
 * Susun soal ujian jadi "halaman" untuk tampilan siswa — murni komputasi,
 * tanpa akses DB, agar mudah diuji unit.
 *
 * Dua sumber penggabungan, TANPA PERNAH dipecah lintas halaman:
 * 1. "Soal per Halaman" (N) — pengaturan seragam per-ujian. Soal berantai
 *    (terikat_sebelumnya, dipakai fitur stimulus bersama) ikut digabung
 *    HANYA bila N > 1. N=1 (default) sengaja tetap satu-satu per halaman
 *    (blok cukup diberi banner "saling berkaitan"), tidak berubah dari
 *    perilaku sebelum fitur ini ada.
 * 2. "Gabung Halaman" (gabung_halaman_sebelumnya) — toggle custom per-soal,
 *    murni tata letak (tanpa banner). SELALU dihormati berapa pun N, karena
 *    ini pilihan eksplisit guru per-soal, independen dari setelan N.
 */

export interface PaginationQuestion {
  terikat_sebelumnya?: boolean | null;
  gabung_halaman_sebelumnya?: boolean | null;
}

/**
 * Segmen tampilan navigasi soal: halaman 1-soal yang berdampingan digabung
 * jadi satu grid polos (tampilan lama, rapat 5 kolom); halaman berisi >1 soal
 * jadi kotak berlabel. Ujian tanpa penggabungan apa pun → satu segmen polos,
 * identik dengan navigasi sebelum fitur soal per halaman ada.
 */
export type NavSegment =
  | { kind: "plain"; indices: number[] }
  | { kind: "group"; pageIndex: number; indices: number[] };

export function buildNavSegments(pages: number[][]): NavSegment[] {
  const segments: NavSegment[] = [];
  pages.forEach((page, pageIndex) => {
    if (page.length > 1) {
      segments.push({ kind: "group", pageIndex, indices: [...page] });
      return;
    }
    const last = segments[segments.length - 1];
    if (last && last.kind === "plain") last.indices.push(...page);
    else segments.push({ kind: "plain", indices: [...page] });
  });
  return segments;
}

/** Hasil: array halaman, tiap halaman = daftar indeks soal (0-based, urutan asli). */
export function buildExamPages(questions: PaginationQuestion[], soalPerHalamanRaw: number): number[][] {
  const soalPerHalaman = Math.max(1, soalPerHalamanRaw || 1);

  const joinsPreviousPage = (idx: number): boolean => {
    const q = questions[idx];
    if (!q) return false;
    return Boolean(q.gabung_halaman_sebelumnya) || (soalPerHalaman > 1 && Boolean(q.terikat_sebelumnya));
  };

  const pages: number[][] = [];
  let i = 0;
  while (i < questions.length) {
    const page: number[] = [];
    let count = 0;
    while (count < soalPerHalaman && i < questions.length) {
      page.push(i);
      count++;
      i++;
    }
    // Halaman berakhir di tengah penggabungan → tarik sisa anggotanya ke
    // halaman ini juga (jangan pernah dipecah lintas halaman).
    while (i < questions.length && joinsPreviousPage(i)) {
      page.push(i);
      i++;
    }
    pages.push(page);
  }
  return pages;
}
