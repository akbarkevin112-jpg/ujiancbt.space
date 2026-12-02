// Nomor HP/WhatsApp Indonesia: dinormalkan ke format internasional tanpa "+"
// (mis. "0812-3456-7890" / "+62 812 3456 7890" → "6281234567890"), siap untuk wa.me.

import { z } from "zod";

/** Normalkan nomor HP Indonesia; null bila bukan nomor seluler yang valid. */
export function normalizeIdPhone(raw: string | null | undefined): string | null {
  const digits = String(raw ?? "").replace(/[^\d]/g, "");
  let n = digits;
  if (n.startsWith("0")) n = "62" + n.slice(1);
  else if (n.startsWith("8")) n = "62" + n;
  // Nomor seluler Indonesia: 62 8xx…, total 10–13 digit setelah kode negara.
  if (!/^628\d{8,12}$/.test(n)) return null;
  return n;
}

/** "6281234567890" → "0812-3456-7890" (untuk tampilan). */
export function formatIdPhone(normalized: string | null | undefined): string {
  const n = String(normalized ?? "");
  if (!n.startsWith("62")) return n;
  const local = "0" + n.slice(2);
  return local.replace(/^(\d{4})(\d{4})(\d+)$/, "$1-$2-$3");
}

export const PHONE_ERROR = "Nomor HP/WhatsApp tidak valid. Contoh: 0812-3456-7890";

/** Field wajib nomor HP/WA: divalidasi lalu dinormalkan ke 62…. */
export const phoneSchema = z
  .string({ error: "Nomor HP/WhatsApp wajib diisi" })
  .trim()
  .min(1, "Nomor HP/WhatsApp wajib diisi")
  .max(30, PHONE_ERROR)
  .refine((v) => normalizeIdPhone(v) !== null, PHONE_ERROR)
  .transform((v) => normalizeIdPhone(v) as string);
