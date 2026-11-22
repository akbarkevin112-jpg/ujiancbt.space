/**
 * Aturan saat ujian ramai (ratusan siswa bersamaan, sering dari beberapa sekolah sekaligus).
 */
import type { createServiceClient } from "@/lib/supabase/server";

type Svc = ReturnType<typeof createServiceClient>;

/**
 * Jawaban yang dikirim tepat saat waktu habis masih diterima selama jeda ini.
 * Saat ratusan siswa menyimpan di detik terakhir, permintaan bisa tiba di server
 * beberapa detik setelah `waktu_selesai`; tanpa jeda, jawaban terakhir itu ditolak.
 */
export const ANSWER_GRACE_MS = 60_000;

export function isPastAnswerDeadline(waktuSelesai: string, now: number = Date.now()): boolean {
  return now > new Date(waktuSelesai).getTime() + ANSWER_GRACE_MS;
}

/**
 * Rentang jeda acak sebelum submit otomatis, supaya pengumpulan tidak serentak di detik yang sama.
 * Uji beban: 1.000 siswa terkumpul dalam 15 detik (±67/dtk) sudah melewati batas database Free;
 * 45 detik menurunkannya ke ±22/dtk. Submit tidak dibatasi waktu, dan jawaban sudah tersimpan
 * sebelum jeda ini (toleransi simpan 60 detik).
 */
export const AUTO_SUBMIT_SPREAD_MS = 45_000;

export function autoSubmitDelay(random: number = Math.random()): number {
  return Math.floor(Math.min(Math.max(random, 0), 1) * AUTO_SUBMIT_SPREAD_MS);
}

/** Jeda antar-percobaan ulang submit otomatis bila server sedang ramai atau koneksi putus. */
export const AUTO_SUBMIT_RETRY_MS = [3_000, 6_000, 12_000];

/**
 * Hitungan peserta bersamaan untuk kuota paket: sesi berstatus login/mengerjakan
 * yang ujiannya BELUM berakhir. Sesi dari ujian yang sudah lewat (laptop mati,
 * browser ditutup sebelum mengumpulkan) tidak ikut memakan kuota.
 * Mengembalikan query builder supaya bisa ditunggu langsung atau dimasukkan ke Promise.all.
 */
export function activeSessionsQuery(svc: Svc, institutionId: string, now: Date = new Date()) {
  return svc
    .from("student_sessions")
    .select("id, exams!inner(waktu_selesai)", { count: "exact", head: true })
    .eq("institution_id", institutionId)
    .in("status", ["login", "in_progress"])
    .gt("exams.waktu_selesai", now.toISOString());
}
