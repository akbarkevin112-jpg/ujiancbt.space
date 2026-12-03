"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import type { AppNotification, NotificationType } from "@/types";
import {
  countMyUnreadNotifications,
  listMyNotifications,
  markAllNotificationsRead,
  markNotificationRead,
} from "@/app/actions/notifications";

/**
 * Poll ringan: hanya jumlah belum dibaca (tanpa isi). Daftar lengkap diambil saat
 * panel dibuka — tab dashboard yang dibiarkan terbuka seharian tidak lagi menarik
 * 30 notifikasi lengkap tiap 45 detik (hemat egress & log database).
 */
const POLL_MS = 60_000;

/** Waktu relatif singkat berbahasa Indonesia. */
function timeAgo(iso: string): string {
  const diff = Date.now() - new Date(iso).getTime();
  const min = Math.floor(diff / 60_000);
  if (min < 1) return "baru saja";
  if (min < 60) return `${min} mnt lalu`;
  const jam = Math.floor(min / 60);
  if (jam < 24) return `${jam} jam lalu`;
  const hari = Math.floor(jam / 24);
  if (hari < 7) return `${hari} hari lalu`;
  return new Date(iso).toLocaleDateString("id-ID", { day: "numeric", month: "short" });
}

const DOT_COLOR: Record<NotificationType, string> = {
  account: "bg-[var(--color-primary)]",
  exam_access: "bg-[var(--color-accent-fg)]",
  exam_reminder: "bg-[var(--color-warning-fg)]",
  system: "bg-[var(--color-text-muted)]",
  message: "bg-[var(--color-success-fg)]",
};

export default function NotificationBell() {
  const router = useRouter();
  const [items, setItems] = useState<AppNotification[]>([]);
  const [unread, setUnread] = useState(0);
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [listLoaded, setListLoaded] = useState(false);
  const panelRef = useRef<HTMLDivElement>(null);
  const openRef = useRef(false);
  const unreadRef = useRef(0);
  useEffect(() => {
    openRef.current = open;
    unreadRef.current = unread;
  }, [open, unread]);

  /** Daftar lengkap (dipakai saat panel dibuka). */
  const refresh = useCallback(async () => {
    try {
      const res = await listMyNotifications();
      setItems(res.items);
      setUnread(res.unread);
      setListLoaded(true);
    } catch {
      /* diam — jaringan sesaat; coba lagi di poll berikutnya */
    }
  }, []);

  /** Poll ringan: jumlah belum dibaca saja; daftar ikut disegarkan hanya bila panel terbuka. */
  const pollCount = useCallback(async () => {
    try {
      const res = await countMyUnreadNotifications();
      if (res.unread !== unreadRef.current) setListLoaded(false); // daftar lama basi → ambil ulang saat dibuka
      setUnread(res.unread);
      if (openRef.current) void refresh();
    } catch {
      /* diam — coba lagi di poll berikutnya */
    }
  }, [refresh]);

  // Poll berkala + saat tab kembali fokus.
  useEffect(() => {
    let active = true;
    // Tab tersembunyi tidak polling (hemat CPU server); disegarkan saat dibuka lagi.
    const tick = () => {
      if (active && document.visibilityState !== "hidden") void pollCount();
    };
    tick();
    const id = window.setInterval(tick, POLL_MS);
    const onVis = () => {
      if (document.visibilityState === "visible") tick();
    };
    document.addEventListener("visibilitychange", onVis);
    return () => {
      active = false;
      window.clearInterval(id);
      document.removeEventListener("visibilitychange", onVis);
    };
  }, [pollCount]);

  // Tutup panel saat klik di luar.
  useEffect(() => {
    if (!open) return;
    const onClick = (e: MouseEvent) => {
      if (panelRef.current && !panelRef.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", onClick);
    return () => document.removeEventListener("mousedown", onClick);
  }, [open]);

  async function handleOpen() {
    const next = !open;
    setOpen(next);
    if (next) void refresh();
  }

  async function handleClickItem(n: AppNotification) {
    if (!n.read_at) {
      setItems((prev) => prev.map((x) => (x.id === n.id ? { ...x, read_at: new Date().toISOString() } : x)));
      setUnread((u) => Math.max(0, u - 1));
      void markNotificationRead(n.id);
    }
    setOpen(false);
    if (n.href) router.push(n.href);
  }

  async function handleMarkAll() {
    if (unread === 0) return;
    setLoading(true);
    setItems((prev) => prev.map((x) => (x.read_at ? x : { ...x, read_at: new Date().toISOString() })));
    setUnread(0);
    try {
      await markAllNotificationsRead();
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="relative" ref={panelRef}>
      <button
        type="button"
        onClick={handleOpen}
        aria-label={unread > 0 ? `Notifikasi (${unread} belum dibaca)` : "Notifikasi"}
        aria-expanded={open}
        className="relative rounded-[var(--radius-md)] p-2 text-[var(--color-text-muted)] transition-colors hover:bg-[var(--color-surface-light)] hover:text-[var(--color-text)]"
      >
        <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20" fill="currentColor" className="h-5 w-5">
          <path fillRule="evenodd" d="M10 2a6 6 0 0 0-6 6c0 1.887-.454 3.665-1.257 5.234a.75.75 0 0 0 .515 1.076 32.91 32.91 0 0 0 3.256.508 3.5 3.5 0 0 0 6.972 0 32.903 32.903 0 0 0 3.256-.508.75.75 0 0 0 .515-1.076A11.448 11.448 0 0 1 16 8a6 6 0 0 0-6-6ZM8.05 14.943a33.54 33.54 0 0 0 3.9 0 2 2 0 0 1-3.9 0Z" clipRule="evenodd" />
        </svg>
        {unread > 0 && (
          <span className="absolute -right-0.5 -top-0.5 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-[var(--color-danger)] px-1 text-[10px] font-bold leading-none text-white shadow-token-sm">
            {unread > 9 ? "9+" : unread}
          </span>
        )}
      </button>

      {open && (
        <div className="absolute right-0 z-50 mt-2 w-80 max-w-[calc(100vw-2rem)] overflow-hidden rounded-[var(--radius-lg)] border border-[var(--color-border)] bg-[var(--color-surface)] shadow-token-lg">
          <div className="flex items-center justify-between border-b border-[var(--color-border)] px-4 py-3">
            <span className="text-sm font-bold">Notifikasi</span>
            <button
              type="button"
              onClick={handleMarkAll}
              disabled={unread === 0 || loading}
              className="text-xs font-semibold text-[var(--color-accent-fg)] transition-opacity hover:opacity-80 disabled:cursor-not-allowed disabled:opacity-40"
            >
              Tandai semua dibaca
            </button>
          </div>

          <div className="max-h-[min(70vh,28rem)] overflow-y-auto">
            {!listLoaded && items.length === 0 ? (
              <p className="px-4 py-6 text-center text-sm text-[var(--color-text-muted)]">Memuat…</p>
            ) : items.length === 0 ? (
              <div className="px-4 py-10 text-center text-sm text-[var(--color-text-muted)]">
                Belum ada notifikasi.
              </div>
            ) : (
              <ul className="divide-y divide-[var(--color-border)]">
                {items.map((n) => (
                  <li key={n.id}>
                    <button
                      type="button"
                      onClick={() => handleClickItem(n)}
                      className={`flex w-full gap-3 px-4 py-3 text-left transition-colors hover:bg-[var(--color-surface-light)] ${
                        n.read_at ? "" : "bg-[var(--color-accent-bg)]/40"
                      }`}
                    >
                      <span className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${n.read_at ? "bg-transparent" : DOT_COLOR[n.type] ?? DOT_COLOR.system}`} />
                      <span className="min-w-0 flex-1">
                        <span className="flex items-baseline justify-between gap-2">
                          <span className={`truncate text-sm ${n.read_at ? "font-medium text-[var(--color-text)]" : "font-bold text-[var(--color-text)]"}`}>
                            {n.title}
                          </span>
                          <span className="shrink-0 text-[10px] text-[var(--color-text-muted)]">{timeAgo(n.created_at)}</span>
                        </span>
                        {n.body && (
                          <span className="mt-0.5 block text-xs leading-relaxed text-[var(--color-text-muted)]">{n.body}</span>
                        )}
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
