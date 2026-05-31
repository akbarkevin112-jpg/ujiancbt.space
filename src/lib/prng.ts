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
