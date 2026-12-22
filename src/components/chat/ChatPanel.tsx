"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import clsx from "clsx";
import Button from "@/components/ui/button";
import Icon from "@/components/ui/icon";
import Modal from "@/components/ui/modal";
import ConfirmDialog from "@/components/ui/confirm-dialog";
import { useToast } from "@/components/ui/toast";
import { createClient } from "@/lib/supabase/client";
import {
  listConversations,
  openConversation,
  sendMessage,
  deleteMessage,
  startConversation,
  contactSuperAdmin,
  markConversationRead,
  saBroadcast,
} from "@/app/actions/chat";
import type { ChatContact, ChatMessage, ConversationSummary } from "@/types";

function timeShort(iso: string): string {
  const d = new Date(iso);
  const today = new Date();
  if (d.toDateString() === today.toDateString())
    return d.toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit" });
  return d.toLocaleDateString("id-ID", { day: "numeric", month: "short" });
}

function initials(name: string) {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0])
    .join("")
    .toUpperCase();
}

function Avatar({ title, broadcast }: { title: string; broadcast?: boolean }) {
  return (
    <span
      aria-hidden="true"
      className={clsx(
        "flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-[13px] font-semibold",
        broadcast
          ? "bg-[var(--color-nav)] text-white"
          : "bg-[var(--color-surface-hover)] text-[var(--color-nav)] dark:text-[var(--color-text)]"
      )}
    >
      {broadcast ? <Icon name="bell" size={16} /> : initials(title)}
    </span>
  );
}

export default function ChatPanel({
  meId,
  contacts,
  showContactSuperAdmin = false,
  showBroadcast = false,
  initialOpenSuperAdmin = false,
  heightClass = "h-[calc(100vh-12rem)] min-h-[28rem]",
  compact = false,
}: {
  meId: string;
  contacts: ChatContact[];
  showContactSuperAdmin?: boolean;
  showBroadcast?: boolean;
  initialOpenSuperAdmin?: boolean;
  heightClass?: string;
  /** Paksa tata letak 1 kolom (daftar ATAU jendela) — untuk widget mengambang. */
  compact?: boolean;
}) {
  const toast = useToast();
  const [convs, setConvs] = useState<ConversationSummary[]>([]);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [loadingMsgs, setLoadingMsgs] = useState(false);
  const [body, setBody] = useState("");
  const [sending, setSending] = useState(false);
  const [confirmDel, setConfirmDel] = useState<ChatMessage | null>(null);
  const [deleting, setDeleting] = useState(false);
  const cacheRef = useRef<Map<string, ChatMessage[]>>(new Map());
  const [picker, setPicker] = useState(false);
  const [bcOpen, setBcOpen] = useState(false);
  const [bcBody, setBcBody] = useState("");
  const [bcTarget, setBcTarget] = useState<"admins" | "all">("admins");
  const activeRef = useRef<string | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);

  const activeConv = convs.find((c) => c.id === activeId) ?? null;
  const isBroadcastConv = activeConv?.jenis === "broadcast";
  const canCompose = !isBroadcastConv || showBroadcast; // broadcast: hanya super admin yang menulis

  const refreshConvs = useCallback(async () => {
    try {
      setConvs(await listConversations());
    } catch {
      /* diam */
    }
  }, []);

  const openConv = useCallback(async (id: string) => {
    setActiveId(id);
    activeRef.current = id;
    const cached = cacheRef.current.get(id);
    if (cached) {
      setMessages(cached);
      setLoadingMsgs(false);
    } else {
      setMessages([]);
      setLoadingMsgs(true);
    }
    const msgs = await openConversation(id);
    if (activeRef.current !== id) return; // user sudah pindah percakapan
    setMessages(msgs);
    cacheRef.current.set(id, msgs);
    setLoadingMsgs(false);
    void listConversations().then(setConvs);
  }, []);

  // Muat awal + opsi buka super admin.
  useEffect(() => {
    let active = true;
    (async () => {
      if (initialOpenSuperAdmin) {
        const res = await contactSuperAdmin();
        if (active && res.conversationId) await openConv(res.conversationId);
      }
      const list = await listConversations();
      if (active) setConvs(list);
    })();
    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Realtime: pesan baru di percakapan yang boleh kulihat (RLS).
  useEffect(() => {
    const supabase = createClient();
    const ch = supabase
      .channel("chat-messages")
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "messages" }, (payload) => {
        const m = payload.new as ChatMessage;
        if (m.conversation_id === activeRef.current) {
          setMessages((prev) => {
            const next = prev.some((x) => x.id === m.id) ? prev : [...prev, m];
            cacheRef.current.set(m.conversation_id, next);
            return next;
          });
          if (m.sender_id !== meId) void markConversationRead(m.conversation_id);
        }
        void refreshConvs();
      })
      .on("postgres_changes", { event: "UPDATE", schema: "public", table: "messages" }, (payload) => {
        // Soft-delete (atau perubahan pesan) → perbarui pesan di daftar.
        const m = payload.new as ChatMessage & { deleted_at?: string | null };
        const patched: ChatMessage = { ...m, body: m.deleted_at ? "" : m.body, deleted: !!m.deleted_at };
        setMessages((prev) => {
          if (!prev.some((x) => x.id === patched.id)) return prev;
          const next = prev.map((x) => (x.id === patched.id ? patched : x));
          cacheRef.current.set(patched.conversation_id, next);
          return next;
        });
        void refreshConvs();
      })
      .subscribe();
    return () => {
      void supabase.removeChannel(ch);
    };
  }, [meId, refreshConvs]);

  // Auto-scroll ke bawah saat pesan bertambah.
  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight });
  }, [messages]);

  const handleSend = async () => {
    const text = body.trim();
    if (!text || !activeId || sending) return;
    setSending(true);
    try {
      const res = await sendMessage(activeId, text);
      if (res.error) {
        toast.error(res.error);
        return;
      }
      setBody("");
      const msgs = await openConversation(activeId);
      setMessages(msgs);
      cacheRef.current.set(activeId, msgs);
      void refreshConvs();
    } finally {
      setSending(false);
    }
  };

  const doDelete = async () => {
    const m = confirmDel;
    if (!m) return;
    setDeleting(true);
    const res = await deleteMessage(m.id);
    setDeleting(false);
    setConfirmDel(null);
    if (res.error) {
      toast.error(res.error);
      return;
    }
    setMessages((prev) => {
      const next = prev.map((x) => (x.id === m.id ? { ...x, body: "", deleted: true } : x));
      cacheRef.current.set(m.conversation_id, next);
      return next;
    });
    void refreshConvs();
  };

  const handleStart = async (profileId: string) => {
    setPicker(false);
    const res = await startConversation(profileId);
    if (res.error) {
      toast.error(res.error);
      return;
    }
    if (res.conversationId) {
      await refreshConvs();
      await openConv(res.conversationId);
    }
  };

  const handleContactSU = async () => {
    setPicker(false);
    const res = await contactSuperAdmin();
    if (res.error) {
      toast.error(res.error);
      return;
    }
    if (res.conversationId) {
      await refreshConvs();
      await openConv(res.conversationId);
    }
  };

  const handleBroadcast = async () => {
    const text = bcBody.trim();
    if (!text) return;
    const res = await saBroadcast(text, bcTarget);
    if (res.error) {
      toast.error(res.error);
      return;
    }
    toast.success("Pengumuman terkirim.");
    setBcBody("");
    setBcOpen(false);
    void refreshConvs();
  };

  return (
    <div className={`flex ${heightClass} overflow-hidden rounded-[var(--radius-lg)] border border-[var(--color-border-light)] bg-[var(--color-surface)] shadow-token-lg`}>
      {/* Daftar percakapan */}
      <div
        className={`flex w-full flex-col ${
          compact ? "" : "border-r border-[var(--color-border)] sm:w-72"
        } ${activeId ? (compact ? "hidden" : "hidden sm:flex") : "flex"}`}
      >
        <div className="flex items-center justify-between gap-2 border-b border-[var(--color-border)] px-4 py-3">
          <span className="text-base font-semibold">Pesan</span>
          <div className="flex gap-1.5">
            {showBroadcast && (
              <Button type="button" size="sm" variant="secondary" onClick={() => setBcOpen(true)}>
                Pengumuman
              </Button>
            )}
            <Button type="button" size="sm" icon={<Icon name="plus" size={15} />} onClick={() => setPicker(true)}>
              Baru
            </Button>
          </div>
        </div>
        <div className="flex-1 overflow-y-auto">
          {convs.length === 0 ? (
            <p className="px-4 py-8 text-center text-sm text-[var(--color-text-muted)]">Belum ada percakapan.</p>
          ) : (
            convs.map((c) => {
              const active = c.id === activeId;
              return (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => openConv(c.id)}
                  aria-current={active ? "true" : undefined}
                  className={clsx(
                    "flex w-full items-start gap-3 border-b border-l-[3px] border-b-[var(--color-border)] px-4 py-3 text-left transition-colors",
                    active
                      ? "border-l-[var(--color-primary)] bg-[var(--color-info-bg)]"
                      : "border-l-transparent hover:bg-[var(--color-surface-hover)]"
                  )}
                >
                  <Avatar title={c.title} broadcast={c.jenis === "broadcast"} />
                  <span className="min-w-0 flex-1">
                    <span className="flex items-baseline justify-between gap-2">
                      <span className="truncate text-[15px] font-medium">{c.title}</span>
                      {c.lastAt && <span className="shrink-0 text-xs text-[var(--color-text-muted)]">{timeShort(c.lastAt)}</span>}
                    </span>
                    <span className="mt-0.5 flex items-center justify-between gap-2">
                      <span className="truncate text-sm text-[var(--color-text-muted)]">{c.lastMessage ?? c.subtitle ?? ""}</span>
                      {c.unread > 0 && (
                        <span className="flex h-5 min-w-[20px] shrink-0 items-center justify-center rounded-full bg-[var(--color-danger)] px-1.5 text-[11px] font-semibold text-white">
                          {c.unread}
                        </span>
                      )}
                    </span>
                  </span>
                </button>
              );
            })
          )}
        </div>
      </div>

      {/* Jendela chat */}
      <div className={`flex-1 flex-col ${activeId ? "flex" : compact ? "hidden" : "hidden sm:flex"}`}>
        {activeConv ? (
          <>
            <div className="flex items-center gap-2.5 border-b border-[var(--color-border)] px-4 py-3">
              <button
                type="button"
                onClick={() => {
                  setActiveId(null);
                  activeRef.current = null;
                }}
                className={`-ml-1.5 rounded-md p-1 text-[var(--color-text-muted)] hover:bg-[var(--color-surface-hover)] ${compact ? "" : "sm:hidden"}`}
                aria-label="Kembali ke daftar percakapan"
              >
                <Icon name="chevl" size={18} />
              </button>
              <Avatar title={activeConv.title} broadcast={isBroadcastConv} />
              <div className="min-w-0">
                <p className="truncate text-[15px] font-semibold">{activeConv.title}</p>
                {activeConv.subtitle && <p className="truncate text-[13px] text-[var(--color-text-muted)]">{activeConv.subtitle}</p>}
              </div>
            </div>
            <div ref={scrollRef} className="flex-1 space-y-2.5 overflow-y-auto px-4 py-4">
              {loadingMsgs && messages.length === 0 ? (
                <p className="py-8 text-center text-sm text-[var(--color-text-muted)]">Memuat…</p>
              ) : messages.length === 0 ? (
                <p className="py-8 text-center text-sm text-[var(--color-text-muted)]">Mulai percakapan…</p>
              ) : (
                messages.map((m) => {
                  const mine = m.sender_id === meId;
                  const canDelete = mine && !m.deleted;
                  return (
                    <div key={m.id} className={`group flex items-center gap-1.5 ${mine ? "justify-end" : "justify-start"}`}>
                      {canDelete && (
                        <button
                          type="button"
                          onClick={() => setConfirmDel(m)}
                          aria-label="Hapus pesan"
                          title="Hapus pesan"
                          className="shrink-0 rounded-full p-1 text-[var(--color-text-muted)] opacity-0 transition-opacity hover:text-[var(--color-danger-fg)] focus:opacity-100 group-hover:opacity-100"
                        >
                          <svg viewBox="0 0 20 20" fill="currentColor" className="h-3.5 w-3.5">
                            <path fillRule="evenodd" d="M8.75 1a1 1 0 0 0-.96.73L7.42 3H4a1 1 0 0 0 0 2h12a1 1 0 1 0 0-2h-3.42l-.37-1.27A1 1 0 0 0 11.25 1h-2.5ZM6 7a1 1 0 0 1 1 1v7a1 1 0 1 1-2 0V8a1 1 0 0 1 1-1Zm4 0a1 1 0 0 1 1 1v7a1 1 0 1 1-2 0V8a1 1 0 0 1 1-1Zm5 1a1 1 0 1 0-2 0v7a1 1 0 1 0 2 0V8Z" clipRule="evenodd" />
                          </svg>
                        </button>
                      )}
                      <div
                        className={`max-w-[78%] rounded-[10px] px-3.5 py-2 text-[15px] ${
                          m.deleted
                            ? "border border-dashed border-[var(--color-border-light)] italic text-[var(--color-text-muted)]"
                            : mine
                              ? "bg-[var(--color-nav)] text-white"
                              : "bg-[var(--color-surface-hover)]"
                        }`}
                      >
                        <p className="whitespace-pre-wrap break-words">{m.deleted ? "Pesan ini dihapus" : m.body}</p>
                        <p className={`mt-0.5 text-right text-xs ${!m.deleted && mine ? "text-white/70" : "text-[var(--color-text-muted)]"}`}>{timeShort(m.created_at)}</p>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
            {canCompose ? (
              <div className="flex items-end gap-2 border-t border-[var(--color-border)] px-3 py-3">
                <textarea
                  value={body}
                  onChange={(e) => setBody(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" && !e.shiftKey) {
                      e.preventDefault();
                      void handleSend();
                    }
                  }}
                  rows={1}
                  placeholder="Tulis pesan… (Enter untuk kirim)"
                  className="max-h-28 flex-1 resize-none rounded-[var(--radius-md)] border border-[var(--color-border-light)] bg-[var(--color-surface)] px-3 py-2 text-[15px] outline-none focus:border-[var(--color-primary-light)]"
                />
                <Button type="button" onClick={handleSend} loading={sending} disabled={!body.trim()}>
                  Kirim
                </Button>
              </div>
            ) : (
              <p className="border-t border-[var(--color-border)] px-3 py-3 text-center text-sm text-[var(--color-text-muted)]">
                Pengumuman dari tim ujiancbt.space, hanya bisa dibaca.
              </p>
            )}
          </>
        ) : (
          <div className="flex flex-1 items-center justify-center text-sm text-[var(--color-text-muted)]">
            Pilih percakapan atau mulai yang baru.
          </div>
        )}
      </div>

      {/* Picker kontak */}
      <Modal open={picker} onClose={() => setPicker(false)} size="sm" title="Percakapan baru" description="Pilih orang yang ingin dihubungi.">
        <div className="-mx-2 max-h-[55vh] overflow-y-auto">
          {showContactSuperAdmin && (
            <button
              type="button"
              onClick={handleContactSU}
              className="flex w-full items-center gap-3 rounded-[var(--radius-md)] px-2 py-2.5 text-left hover:bg-[var(--color-surface-hover)]"
            >
              <Avatar title="Tim ujiancbt.space" broadcast />
              <span className="min-w-0">
                <span className="block text-[15px] font-medium">Tim ujiancbt.space</span>
                <span className="block text-[13px] text-[var(--color-text-muted)]">Bantuan teknis dan langganan</span>
              </span>
            </button>
          )}
          {contacts.length === 0 ? (
            <p className="px-2 py-6 text-center text-sm text-[var(--color-text-muted)]">Tidak ada kontak.</p>
          ) : (
            contacts.map((c) => (
              <button
                key={c.profile_id}
                type="button"
                onClick={() => handleStart(c.profile_id)}
                className="flex w-full items-center gap-3 rounded-[var(--radius-md)] px-2 py-2.5 text-left hover:bg-[var(--color-surface-hover)]"
              >
                <Avatar title={c.full_name} />
                <span className="min-w-0 flex-1 truncate text-[15px] font-medium">{c.full_name}</span>
                <span className="shrink-0 text-[13px] text-[var(--color-text-muted)]">
                  {c.role === "admin" ? "Admin" : c.role === "teacher" ? "Guru" : "Super admin"}
                </span>
              </button>
            ))
          )}
        </div>
      </Modal>

      {/* Broadcast (super admin) */}
      <Modal
        open={bcOpen}
        onClose={() => setBcOpen(false)}
        title="Kirim pengumuman"
        footer={
          <>
            <Button type="button" variant="secondary" onClick={() => setBcOpen(false)}>
              Batal
            </Button>
            <Button type="button" onClick={handleBroadcast} disabled={!bcBody.trim()}>
              Kirim pengumuman
            </Button>
          </>
        }
      >
        <div role="radiogroup" aria-label="Penerima" className="flex flex-wrap gap-x-5 gap-y-2 text-[15px]">
          <label className="flex items-center gap-2">
            <input type="radio" checked={bcTarget === "admins"} onChange={() => setBcTarget("admins")} /> Semua admin
          </label>
          <label className="flex items-center gap-2">
            <input type="radio" checked={bcTarget === "all"} onChange={() => setBcTarget("all")} /> Admin dan guru
          </label>
        </div>
        <textarea
          value={bcBody}
          onChange={(e) => setBcBody(e.target.value)}
          rows={4}
          placeholder="Tulis pengumuman…"
          aria-label="Isi pengumuman"
          className="mt-3 w-full rounded-[var(--radius-md)] border border-[var(--color-border-light)] bg-[var(--color-surface)] px-3 py-2 text-[15px] outline-none focus:border-[var(--color-primary-light)]"
        />
      </Modal>

      <ConfirmDialog
        open={confirmDel !== null}
        title="Hapus pesan ini?"
        description="Pesan akan dihapus untuk semua peserta dan diganti keterangan 'Pesan ini dihapus'."
        confirmLabel="Hapus"
        tone="danger"
        loading={deleting}
        onConfirm={doDelete}
        onCancel={() => setConfirmDel(null)}
      />
    </div>
  );
}
