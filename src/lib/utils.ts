import { type ClassValue, clsx } from "clsx";

/**
 * Gabungkan class Tailwind secara kondisional.
 * Contoh: cn("p-4", isActive && "bg-blue-500", "rounded")
 */
export function cn(...inputs: ClassValue[]) {
  return clsx(inputs);
}

/**
 * Format timestamp ISO ke string yang mudah dibaca.
 * Contoh: "30 Mei 2026, 09:00 WIB"
 */
export function formatDateTime(isoString: string): string {
  return new Date(isoString).toLocaleString("id-ID", {
    day: "numeric",
    month: "long",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "Asia/Jakarta",
    timeZoneName: "short",
  });
}

/**
 * Format poin/bobot agar rapi: bilangan bulat tanpa desimal, pecahan dipangkas
 * ke maksimal 2 desimal tanpa nol berlebih. Contoh: 2.5 → "2.5", 3.34 → "3.34",
 * 1 → "1", 99.90000001 → "99.9".
 */
export function formatPoin(value: number): string {
  if (!Number.isFinite(value)) return "0";
  if (Number.isInteger(value)) return String(value);
  return String(parseFloat(value.toFixed(2)));
}

/**
 * Bagi 100 poin ke `count` soal seserata mungkin dengan presisi 1 desimal,
 * sehingga totalnya TEPAT 100 (atau `total` bila diisi, mis. sisa poin setelah
 * bobot manual). Sisa "sepersepuluh" disebar ke soal-soal pertama.
 * Contoh: 40 → semua 2.5; 30 → 10 soal 3.4 + 20 soal 3.3 (total 100).
 */
export function distributePoints(count: number, total = 100): number[] {
  if (!Number.isFinite(count) || count <= 0) return [];
  const totalDeci = Math.round(total * 10); // 100.0 poin = 1000 sepersepuluh
  if (!Number.isFinite(totalDeci) || totalDeci <= 0) return [];
  const baseDeci = Math.floor(totalDeci / count);
  let remainder = totalDeci - baseDeci * count;
  const result: number[] = [];
  for (let i = 0; i < count; i++) {
    const deci = baseDeci + (remainder > 0 ? 1 : 0);
    if (remainder > 0) remainder--;
    result.push(deci / 10);
  }
  return result;
}
