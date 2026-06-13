// Helper internal pembuat notifikasi in-app. Dipanggil dari server action lain
// (aksi admin, pemberian akses, peringatan ujian). Memakai service-role karena
// tabel notifications tak punya policy INSERT (hanya server yang boleh menulis).
//
// FAIL-OPEN: kegagalan menulis notifikasi TIDAK boleh menggagalkan aksi inti
// (mis. approve guru tetap sukses walau notif gagal / tabel belum dimigrasi).

import { createServiceClient } from "@/lib/supabase/server";
import { sendPushToUsers } from "@/lib/push/fcm";
import type { NotificationType } from "@/types";

export interface NotifyInput {
  userId: string;
  institutionId?: string | null;
  type: NotificationType;
  title: string;
  body?: string | null;
  href?: string | null;
  /** Kunci anti-duplikat (notif sistem). Sama → tak akan dibuat dua kali. */
  dedupeKey?: string | null;
}

function isMissingTable(error: { code?: string; message?: string } | null): boolean {
  if (!error) return false;
  return error.code === "42P01" || (error.message ?? "").includes("notifications");
}

/** Buat satu notifikasi untuk satu user. Mengembalikan true bila tersimpan. */
export async function notify(input: NotifyInput): Promise<boolean> {
  return (await notifyMany([input])) > 0;
}

/**
 * Buat banyak notifikasi sekaligus (mis. beberapa guru di-grant akses).
 * Baris dengan dedupe_key yang sudah ada dilewati (idempoten). Mengembalikan
 * jumlah baris yang berhasil di-insert.
 */
export async function notifyMany(inputs: NotifyInput[]): Promise<number> {
  const rows = inputs
    .filter((n) => n.userId && n.title)
    .map((n) => ({
      user_id: n.userId,
      institution_id: n.institutionId ?? null,
      type: n.type,
      title: n.title,
      body: n.body ?? null,
      href: n.href ?? null,
      dedupe_key: n.dedupeKey ?? null,
    }));
  if (rows.length === 0) return 0;

  try {
    const svc = createServiceClient();
    // ignoreDuplicates → baris yang bentrok dedupe_key tak menimpa/menggagalkan.
    const { data, error } = await svc
      .from("notifications")
      .upsert(rows, { onConflict: "user_id,dedupe_key", ignoreDuplicates: true })
      .select("id");
    if (error) {
      if (isMissingTable(error)) {
        console.warn("Tabel notifications belum ada. Jalankan migration_notifications.sql.");
        return 0;
      }
      console.error("Gagal membuat notifikasi:", error);
      return 0;
    }

    // Kirim push ke perangkat (APK) untuk notif yang baru tersimpan. No-op bila
    // push tak dikonfigurasi (env Firebase kosong) → tak menambah latensi nyata.
    // Fire-and-forget per input agar judul/isi sesuai masing-masing notifikasi.
    try {
      await Promise.allSettled(
        inputs
          .filter((n) => n.userId && n.title)
          .map((n) =>
            sendPushToUsers([n.userId], {
              title: n.title,
              body: n.body,
              href: n.href,
            })
          )
      );
    } catch {
      /* fail-open: push tak boleh menggagalkan notifikasi */
    }

    return data?.length ?? 0;
  } catch (err) {
    console.error("notify() fail-open:", err);
    return 0;
  }
}
