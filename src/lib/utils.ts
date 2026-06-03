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
