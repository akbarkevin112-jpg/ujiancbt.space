/**
 * Bungkus sebuah promise dengan batas waktu. Bila promise tak selesai dalam
 * `ms`, promise hasil di-reject dengan Error(message). Dipakai agar pemanggilan
 * Server Action (mis. impor file) tak menggantung selamanya bila koneksi/fungsi
 * serverless tak merespons.
 */
export function withTimeout<T>(promise: Promise<T>, ms: number, message = "Waktu proses habis"): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new Error(message)), ms);
  });
  return Promise.race([promise, timeout]).finally(() => {
    if (timer) clearTimeout(timer);
  }) as Promise<T>;
}
