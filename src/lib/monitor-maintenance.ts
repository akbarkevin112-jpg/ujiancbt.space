// Jeda pemeliharaan Live Monitor (hemat kuota database saat musim ujian).
// Selama jeda, halaman monitor tidak memuat data apa pun; guru bisa membuka
// "mode darurat" (?darurat=1) yang memuat data sekali tanpa pembaruan otomatis.
// Monitor normal kembali OTOMATIS setelah tanggal di bawah.

export const MONITOR_MAINTENANCE_UNTIL = "2026-12-09T00:00:00+07:00";
export const MONITOR_MAINTENANCE_LABEL = "9 Desember 2026";

export function isMonitorMaintenance(now: number = Date.now()): boolean {
  return now < Date.parse(MONITOR_MAINTENANCE_UNTIL);
}
