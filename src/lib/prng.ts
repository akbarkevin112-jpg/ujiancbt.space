/**
 * Menghasilkan hash 32-bit dari sebuah string.
 * Algoritma: xmur3 (Sangat cocok sebagai seed awal untuk Mulberry32)
 */
function xmur3(str: string): () => number {
  let h = 1779033703 ^ str.length;
  for (let i = 0; i < str.length; i++) {
    h = Math.imul(h ^ str.charCodeAt(i), 3432918353);
    h = (h << 13) | (h >>> 19);
  }
  return function () {
    h = Math.imul(h ^ (h >>> 16), 2246822507);
    h = Math.imul(h ^ (h >>> 13), 3266489909);
    return (h ^= h >>> 16) >>> 0;
  };
}

/**
 * Pseudo-Random Number Generator (PRNG) 32-bit.
 * Algoritma: Mulberry32
 * @param a Nilai seed integer (32-bit).
 * @returns Fungsi yang jika dipanggil akan menghasilkan angka acak antara 0 dan 1.
 */
function mulberry32(a: number): () => number {
  return function () {
    let t = (a += 0x6d2b79f5);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Mengacak array secara konsisten berdasarkan string `seed`.
 * Menggunakan algoritma Fisher-Yates dibantu dengan Seeded PRNG.
 * 
 * @param array Array yang ingin diacak
 * @param seed String untuk menjaga konsistensi pengacakan (misal: ID Sesi Siswa)
 * @returns Array baru yang sudah diacak
 */
export function seededShuffle<T>(array: T[], seed: string): T[] {
  // Buat salinan agar array asli tidak bermutasi
  const shuffled = [...array];
  
  // Inisialisasi fungsi random deterministik
  const seedGenerator = xmur3(seed);
  const random = mulberry32(seedGenerator());

  // Fisher-Yates Shuffle
  for (let i = shuffled.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
  }
  
  return shuffled;
}

/**
 * Mengelompokkan item ke dalam "Blok" berdasarkan suatu kondisi (misal: terikat_sebelumnya),
 * lalu mengacak posisi antar blok secara deterministik.
 * Item di dalam blok yang sama tidak akan berubah urutannya.
 * 
 * @param items Array soal asli yang sudah terurut berdasarkan order_num
 * @param isLinkedFn Fungsi pengecek apakah item ini terikat dengan item sebelumnya
 * @param seed String seed untuk deterministik shuffle
 */
export function blockSeededShuffle<T>(
  items: T[],
  isLinkedFn: (item: T) => boolean,
  seed: string
): T[] {
  if (items.length <= 1) return items;

  // 1. Pecah menjadi array 2 dimensi (Array of Blocks)
  const blocks: T[][] = [];
  
  for (const item of items) {
    if (blocks.length === 0) {
      // Blok pertama
      blocks.push([item]);
    } else {
      if (isLinkedFn(item)) {
        // Gabungkan ke blok terakhir
        blocks[blocks.length - 1].push(item);
      } else {
        // Bikin blok baru
        blocks.push([item]);
      }
    }
  }

  // 2. Acak susunan antar blok
  const shuffledBlocks = seededShuffle(blocks, seed);

  // 3. Flatten (ratakan) blok-blok yang sudah diacak kembali menjadi array 1 dimensi
  return shuffledBlocks.flat();
}

/**
 * Seperti `blockSeededShuffle`, tetapi soal bertanda "kunci nomor" tetap di
 * posisi aslinya. Blok (soal berantai/gabung halaman) yang memuat satu saja soal
 * terkunci ikut terkunci utuh, supaya blok tidak terpecah.
 *
 * Soal lain diacak lintas seluruh nomor yang kosong (bukan hanya di antara dua
 * soal terkunci). Blok diisikan ke celah kosong secara first-fit; bila ada blok
 * yang tak muat di celah mana pun, tiap celah diacak dengan blok aslinya sendiri
 * (selalu muat), jadi blok tidak pernah terpotong oleh soal terkunci.
 *
 * Tanpa soal terkunci, hasilnya IDENTIK dengan `blockSeededShuffle` (urutan sesi
 * yang sedang berjalan tidak berubah).
 */
export function lockedBlockSeededShuffle<T>(
  items: T[],
  isLinkedFn: (item: T) => boolean,
  isLockedFn: (item: T) => boolean,
  seed: string
): T[] {
  if (items.length <= 1 || !items.some(isLockedFn)) {
    return blockSeededShuffle(items, isLinkedFn, seed);
  }

  // 1. Pecah jadi blok (aturan sama dengan blockSeededShuffle).
  const blocks: T[][] = [];
  for (const item of items) {
    if (blocks.length > 0 && isLinkedFn(item)) blocks[blocks.length - 1].push(item);
    else blocks.push([item]);
  }

  // 2. Blok terkunci menempati posisi aslinya; sisanya jadi celah kosong.
  const slots: (T | undefined)[] = new Array(items.length);
  const pool: { block: T[]; segment: number }[] = [];
  const segments: { start: number; length: number }[] = [];
  let pos = 0;
  for (const block of blocks) {
    if (block.some(isLockedFn)) {
      block.forEach((item, k) => (slots[pos + k] = item));
    } else {
      const last = segments[segments.length - 1];
      if (last && last.start + last.length === pos) last.length += block.length;
      else segments.push({ start: pos, length: block.length });
      pool.push({ block, segment: segments.length - 1 });
    }
    pos += block.length;
  }

  const place = (start: number, ordered: T[][]) => {
    let p = start;
    for (const block of ordered) for (const item of block) slots[p++] = item;
  };

  // 3. Acak semua blok bebas, lalu isi celah berurutan secara first-fit.
  const remaining = seededShuffle(pool, seed);
  const plan: T[][][] = [];
  let fits = true;
  for (const segment of segments) {
    let capacity = segment.length;
    const chosen: T[][] = [];
    while (capacity > 0) {
      const idx = remaining.findIndex((entry) => entry.block.length <= capacity);
      if (idx === -1) {
        fits = false;
        break;
      }
      const [entry] = remaining.splice(idx, 1);
      chosen.push(entry.block);
      capacity -= entry.block.length;
    }
    if (!fits) break;
    plan.push(chosen);
  }

  if (fits && remaining.length === 0) {
    segments.forEach((segment, i) => place(segment.start, plan[i]));
  } else {
    // Cadangan: acak tiap celah dengan blok miliknya sendiri.
    segments.forEach((segment, i) => {
      const own = pool.filter((entry) => entry.segment === i).map((entry) => entry.block);
      place(segment.start, seededShuffle(own, `${seed}:${i}`));
    });
  }

  return slots as T[];
}
