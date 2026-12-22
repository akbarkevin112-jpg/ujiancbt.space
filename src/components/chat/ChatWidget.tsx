"use client";

import { useCallback, useEffect, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { getChatBootstrap, getChatUnreadCount, type ChatBootstrap } from "@/app/actions/chat";
import ChatPanel from "@/components/chat/ChatPanel";

/**
 * Widget chat mengambang di kanan-bawah. Tertutup → hanya ikon + badge jumlah
 * pesan belum dibaca. Diklik → panel chat muncul. Membuka otomatis bila ada
 * `?chat=1` (mis. dari klik notifikasi). Dipasang di area non-siswa.
 */
export default function ChatWidget() {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [boot, setBoot] = useState<ChatBootstrap | null>(null);
  const [open, setOpen] = useState(false);
  const [unread, setUnread] = useState(0);
  const [pendingSuperAdmin, setPendingSuperAdmin] = useState(false);

  const refreshUnread = useCallback(async () => {
    try {
      setUnread(await getChatUnreadCount());
    } catch {
      /* diam */
    }
  }, []);

  useEffect(() => {
    let active = true;
    getChatBootstrap().then((b) => {
      if (!active) return;
      setBoot(b);
      if (b?.enabled) void refreshUnread();
    });
    return () => {
      active = false;
    };
  }, [refreshUnread]);

  // Badge live: pesan baru via realtime → hitung ulang.
  useEffect(() => {
    if (!boot?.enabled) return;
    const supa = createClient();
    const ch = supa
      .channel("chat-badge")
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "messages" }, () => void refreshUnread())
      .subscribe();
    return () => {
      void supa.removeChannel(ch);
    };
  }, [boot?.enabled, refreshUnread]);

  // Jaring pengaman (realtime di atas sudah jalur utama): poll jarang, hanya saat
  // tab terlihat, + segarkan saat tab kembali fokus.
  useEffect(() => {
    if (!boot?.enabled) return;
    const id = window.setInterval(() => {
      if (document.visibilityState !== "hidden") void refreshUnread();
    }, 120_000);
    const onVis = () => {
      if (document.visibilityState === "visible") void refreshUnread();
    };
    document.addEventListener("visibilitychange", onVis);
    return () => {
      window.clearInterval(id);
      document.removeEventListener("visibilitychange", onVis);
    };
  }, [boot?.enabled, refreshUnread]);

  // Deep-link: ?chat=1 (&su=1) membuka widget (mis. dari notifikasi / welcome).
  useEffect(() => {
    if (!boot?.enabled) return;
    if (searchParams.get("chat") === "1") {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setOpen(true);
      if (searchParams.get("su") === "1" && boot.showContactSuperAdmin) setPendingSuperAdmin(true);
      router.replace(pathname);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchParams, boot?.enabled]);

  if (!boot?.enabled) return null;

  const toggle = () => {
    setOpen((o) => {
      const next = !o;
      if (!next) {
        setPendingSuperAdmin(false);
        void refreshUnread();
      }
      return next;
    });
  };

  return (
    <>
      {open && (
        <div className="fixed bottom-24 right-4 z-[80] w-[min(380px,calc(100vw-2rem))]">
          <ChatPanel
            meId={boot.meId}
            contacts={boot.contacts}
            showContactSuperAdmin={boot.showContactSuperAdmin}
            showBroadcast={boot.showBroadcast}
            initialOpenSuperAdmin={pendingSuperAdmin}
            heightClass="h-[min(520px,calc(100vh-12rem))]"
            compact
          />
        </div>
      )}

      <button
        type="button"
        onClick={toggle}
        aria-label={open ? "Tutup pesan" : unread > 0 ? `Pesan (${unread} belum dibaca)` : "Pesan"}
        className="fixed bottom-4 right-4 z-[80] flex h-14 w-14 items-center justify-center rounded-full bg-[var(--color-nav)] text-white shadow-token-lg transition-transform hover:-translate-y-0.5 active:translate-y-0 dark:ring-1 dark:ring-white/25"
      >
        {open ? (
          <svg viewBox="0 0 20 20" fill="currentColor" className="h-6 w-6">
            <path d="M6.28 5.22a.75.75 0 0 0-1.06 1.06L8.94 10l-3.72 3.72a.75.75 0 1 0 1.06 1.06L10 11.06l3.72 3.72a.75.75 0 1 0 1.06-1.06L11.06 10l3.72-3.72a.75.75 0 0 0-1.06-1.06L10 8.94 6.28 5.22Z" />
          </svg>
        ) : (
          <svg viewBox="0 0 20 20" fill="currentColor" className="h-6 w-6">
            <path fillRule="evenodd" d="M10 3c-4.418 0-8 2.91-8 6.5 0 1.61.72 3.08 1.91 4.21-.07.86-.34 1.86-.94 2.62-.18.23-.06.57.23.62 1.62.28 3.1-.18 4.06-.66.86.27 1.78.41 2.74.41 4.418 0 8-2.91 8-6.5S14.418 3 10 3Z" clipRule="evenodd" />
          </svg>
        )}
        {!open && unread > 0 && (
          <span className="absolute -right-0.5 -top-0.5 flex h-5 min-w-[20px] items-center justify-center rounded-full bg-[var(--color-danger)] px-1 text-[11px] font-bold leading-none text-white shadow-token-sm ring-2 ring-[var(--color-surface)]">
            {unread > 9 ? "9+" : unread}
          </span>
        )}
      </button>
    </>
  );
}
