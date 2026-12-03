"use server";

import { createServiceClient } from "@/lib/supabase/server";
import { getActiveUser, type ActiveSession } from "@/lib/auth";
import { notifyMany } from "@/lib/notify";
import type { AppNotification } from "@/types";

const FETCH_LIMIT = 30;
/** Ujian dianggap "akan dimulai" bila mulai dalam ≤ jendela ini (menit). */
const REMINDER_WINDOW_MIN = 60;

function isMissingTable(error: { code?: string; message?: string } | null): boolean {
  if (!error) return false;
  return error.code === "42P01" || (error.message ?? "").includes("notifications");
}

export interface NotificationList {
  items: AppNotification[];
  unread: number;
  /** false bila tabel belum dimigrasi (UI bisa diam, tak perlu error keras). */
  supported: boolean;
}

/**
 * Hasilkan notifikasi "ujian akan dimulai" untuk ujian milik guru yang waktu
 * mulainya dalam REMINDER_WINDOW_MIN menit ke depan. Idempoten via dedupe_key
 * (di-key pada jadwal mulai → reschedule akan mengingatkan ulang). Fail-open.
 */
async function syncExamReminders(session: ActiveSession): Promise<void> {
  if (session.profile.role !== "teacher") return;
  try {
    const svc = createServiceClient();
    const now = Date.now();
    const horizon = new Date(now + REMINDER_WINDOW_MIN * 60_000).toISOString();
    const nowIso = new Date(now).toISOString();

    const { data: exams, error } = await svc
      .from("exams")
      .select("id, mapel, waktu_mulai, waktu_selesai, tipe_ujian, archived_at")
      .eq("created_by", session.user.id)
      .neq("tipe_ujian", "bank")
      .gt("waktu_mulai", nowIso)
      .lte("waktu_mulai", horizon);
    if (error || !exams || exams.length === 0) return;

    const candidates = exams.filter((e) => {
      if (e.archived_at) return false;
      // Belum berakhir (jaga-jaga bila waktu_selesai < mulai karena data lama).
      return !e.waktu_selesai || new Date(e.waktu_selesai).getTime() > now;
    });
    if (candidates.length === 0) return;

    await notifyMany(
      candidates.map((e) => {
        const start = new Date(e.waktu_mulai).getTime();
        const minsLeft = Math.max(1, Math.round((start - now) / 60_000));
        const jam = new Date(e.waktu_mulai).toLocaleTimeString("id-ID", {
          hour: "2-digit",
          minute: "2-digit",
        });
        return {
          userId: session.user.id,
          institutionId: session.profile.institution_id ?? null,
          type: "exam_reminder" as const,
          title: "Ujian akan dimulai",
          body: `${e.mapel} dimulai pukul ${jam} (±${minsLeft} menit lagi).`,
          href: `/teacher/exams/${e.id}/monitor`,
          dedupeKey: `exam-start:${e.id}:${e.waktu_mulai}`,
        };
      })
    );
  } catch (err) {
    console.error("syncExamReminders fail-open:", err);
  }
}

/** Daftar notifikasi terbaru + jumlah belum dibaca untuk user yang login. */
export async function listMyNotifications(): Promise<NotificationList> {
  const session = await getActiveUser();
  if (!session) return { items: [], unread: 0, supported: true };

  // Hasilkan peringatan ujian (bila ada) sebelum membaca daftar.
  await syncExamReminders(session);

  const svc = createServiceClient();
  const { data, error } = await svc
    .from("notifications")
    .select("id, user_id, institution_id, type, title, body, href, read_at, created_at")
    .eq("user_id", session.user.id)
    .order("created_at", { ascending: false })
    .limit(FETCH_LIMIT);

  if (error) {
    if (isMissingTable(error)) return { items: [], unread: 0, supported: false };
    console.error("Gagal mengambil notifikasi:", error);
    return { items: [], unread: 0, supported: true };
  }

  const items = (data || []) as AppNotification[];
  const unread = items.reduce((acc, n) => acc + (n.read_at ? 0 : 1), 0);
  return { items, unread, supported: true };
}

/**
 * Polling ringan untuk lonceng: hanya JUMLAH belum dibaca (tanpa isi notifikasi).
 * Daftar lengkap diambil lewat listMyNotifications saat panel dibuka atau saat
 * jumlah ini berubah — jauh lebih hemat egress database untuk tab yang dibiarkan terbuka.
 */
export async function countMyUnreadNotifications(): Promise<{ unread: number; supported: boolean }> {
  const session = await getActiveUser();
  if (!session) return { unread: 0, supported: true };

  // Peringatan ujian tetap dibuat lewat polling ini (query ringan, biasanya kosong).
  await syncExamReminders(session);

  const svc = createServiceClient();
  const { count, error } = await svc
    .from("notifications")
    .select("id", { count: "exact", head: true })
    .eq("user_id", session.user.id)
    .is("read_at", null);
  if (error) {
    if (isMissingTable(error)) return { unread: 0, supported: false };
    console.error("Gagal menghitung notifikasi:", error);
    return { unread: 0, supported: true };
  }
  return { unread: count ?? 0, supported: true };
}

/** Tandai satu notifikasi sebagai sudah dibaca (hanya milik sendiri). */
export async function markNotificationRead(
  id: string
): Promise<{ ok?: boolean; error?: string }> {
  const session = await getActiveUser();
  if (!session) return { error: "Akses ditolak" };
  if (!id) return { error: "ID tidak valid" };

  const svc = createServiceClient();
  const { error } = await svc
    .from("notifications")
    .update({ read_at: new Date().toISOString() })
    .eq("id", id)
    .eq("user_id", session.user.id)
    .is("read_at", null);
  if (error) {
    if (isMissingTable(error)) return { ok: true };
    console.error("Gagal menandai notifikasi:", error);
    return { error: "Gagal memperbarui notifikasi" };
  }
  return { ok: true };
}

/** Tandai semua notifikasi user sebagai sudah dibaca. */
export async function markAllNotificationsRead(): Promise<{ ok?: boolean; error?: string }> {
  const session = await getActiveUser();
  if (!session) return { error: "Akses ditolak" };

  const svc = createServiceClient();
  const { error } = await svc
    .from("notifications")
    .update({ read_at: new Date().toISOString() })
    .eq("user_id", session.user.id)
    .is("read_at", null);
  if (error) {
    if (isMissingTable(error)) return { ok: true };
    console.error("Gagal menandai semua notifikasi:", error);
    return { error: "Gagal memperbarui notifikasi" };
  }
  return { ok: true };
}
