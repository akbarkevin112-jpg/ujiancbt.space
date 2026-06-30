"use server";

import { createServiceClient } from "@/lib/supabase/server";
import { getActiveUser, isTenantManager } from "@/lib/auth";
import { isSuperAdmin } from "@/lib/super-admin";
import { notifyMany } from "@/lib/notify";
import { chatAccessAllowed } from "@/lib/chat-access";
import type { ChatMessage, ConversationSummary, ChatContact, UserRole } from "@/types";

const MAX_BODY = 5000;

type Svc = ReturnType<typeof createServiceClient>;

function roleHref(role: UserRole): string {
  // Membuka widget chat mengambang via parameter ?chat=1.
  if (role === "admin" || role === "teacher_solo") return "/admin?chat=1";
  if (role === "teacher") return "/teacher?chat=1";
  return "/super-admin?chat=1";
}
function roleLabel(role: UserRole): string {
  if (role === "admin") return "Admin";
  if (role === "teacher") return "Guru";
  if (role === "teacher_solo") return "Guru Mandiri";
  return "Super Admin";
}
function snippet(s: string): string {
  return s.length > 80 ? s.slice(0, 80) + "…" : s;
}

async function isParticipant(svc: Svc, conv: string, uid: string): Promise<boolean> {
  const { data } = await svc
    .from("conversation_participants")
    .select("profile_id")
    .eq("conversation_id", conv)
    .eq("profile_id", uid)
    .maybeSingle();
  return !!data;
}

/** DM yang sudah ada antara dua profil (jenis dm). null bila belum ada. */
async function findDm(svc: Svc, a: string, b: string): Promise<string | null> {
  const { data: aParts } = await svc.from("conversation_participants").select("conversation_id").eq("profile_id", a);
  const aIds = (aParts ?? []).map((x) => x.conversation_id);
  if (aIds.length === 0) return null;
  const { data: bParts } = await svc
    .from("conversation_participants")
    .select("conversation_id")
    .eq("profile_id", b)
    .in("conversation_id", aIds);
  const shared = (bParts ?? []).map((x) => x.conversation_id);
  if (shared.length === 0) return null;
  const { data: convs } = await svc.from("conversations").select("id").in("id", shared).eq("jenis", "dm").limit(1);
  return convs?.[0]?.id ?? null;
}

// ───────────────────────── Baca ─────────────────────────

export async function listConversations(): Promise<ConversationSummary[]> {
  const session = await getActiveUser();
  if (!session) return [];
  const svc = createServiceClient();
  const me = session.user.id;

  const { data: myParts, error } = await svc
    .from("conversation_participants")
    .select("conversation_id, last_read_at")
    .eq("profile_id", me);
  if (error) return []; // tabel belum ada / error → diam
  const convIds = (myParts ?? []).map((p) => p.conversation_id);
  if (convIds.length === 0) return [];
  const lastReadMap = new Map((myParts ?? []).map((p) => [p.conversation_id, p.last_read_at as string | null]));

  const [{ data: convs }, { data: allParts }] = await Promise.all([
    svc.from("conversations").select("id, jenis, judul, updated_at").in("id", convIds),
    svc.from("conversation_participants").select("conversation_id, profile_id").in("conversation_id", convIds),
  ]);

  const otherIds = Array.from(new Set((allParts ?? []).filter((p) => p.profile_id !== me).map((p) => p.profile_id)));
  const profMap = new Map<string, { full_name: string; role: UserRole }>();
  if (otherIds.length) {
    const { data: profs } = await svc.from("profiles").select("id, full_name, role").in("id", otherIds);
    for (const p of profs ?? []) profMap.set(p.id, { full_name: p.full_name, role: p.role as UserRole });
  }

  const { data: msgs } = await svc
    .from("messages")
    .select("conversation_id, body, created_at, sender_id, deleted_at")
    .in("conversation_id", convIds)
    .order("created_at", { ascending: false })
    .limit(2000);

  const lastByConv = new Map<string, { body: string; at: string }>();
  const unreadByConv = new Map<string, number>();
  for (const m of msgs ?? []) {
    if (!lastByConv.has(m.conversation_id))
      lastByConv.set(m.conversation_id, { body: m.deleted_at ? "Pesan dihapus" : m.body, at: m.created_at });
    const lr = lastReadMap.get(m.conversation_id);
    if (m.sender_id !== me && (!lr || new Date(m.created_at) > new Date(lr))) {
      unreadByConv.set(m.conversation_id, (unreadByConv.get(m.conversation_id) ?? 0) + 1);
    }
  }

  const othersByConv = new Map<string, string[]>();
  for (const p of allParts ?? []) {
    if (p.profile_id === me) continue;
    const arr = othersByConv.get(p.conversation_id) ?? [];
    arr.push(p.profile_id);
    othersByConv.set(p.conversation_id, arr);
  }

  const result: ConversationSummary[] = (convs ?? []).map((c) => {
    let title = c.judul ?? "Percakapan";
    let subtitle: string | null = null;
    if (c.jenis === "broadcast") {
      title = c.judul ?? "Pengumuman";
      subtitle = "Broadcast";
    } else {
      const profs = (othersByConv.get(c.id) ?? [])
        .map((id) => profMap.get(id))
        .filter((p): p is { full_name: string; role: UserRole } => !!p);
      // Tampilkan lawan bicara utama: utamakan non-super-admin (mis. admin),
      // agar super admin melihat nama admin (bukan sesama super admin).
      const pick = profs.find((p) => p.role !== "super_admin") ?? profs[0];
      if (pick) {
        title = pick.full_name;
        subtitle = roleLabel(pick.role);
      }
    }
    const last = lastByConv.get(c.id);
    return {
      id: c.id,
      jenis: c.jenis as "dm" | "broadcast",
      title,
      subtitle,
      lastMessage: last?.body ?? null,
      lastAt: last?.at ?? c.updated_at,
      unread: unreadByConv.get(c.id) ?? 0,
    };
  });
  result.sort((a, b) => (b.lastAt ?? "").localeCompare(a.lastAt ?? ""));
  return result;
}

export async function getChatUnreadCount(): Promise<number> {
  const list = await listConversations();
  return list.reduce((a, c) => a + c.unread, 0);
}

/** Petakan baris DB → ChatMessage; pesan terhapus → body kosong + flag deleted. */
function mapMsgRows(data: unknown): ChatMessage[] {
  const rows = (data ?? []) as Array<{
    id: string;
    conversation_id: string;
    sender_id: string | null;
    body: string;
    created_at: string;
    deleted_at?: string | null;
  }>;
  return rows.map((m) => ({
    id: m.id,
    conversation_id: m.conversation_id,
    sender_id: m.sender_id,
    body: m.deleted_at ? "" : m.body,
    created_at: m.created_at,
    deleted: !!m.deleted_at,
  }));
}

export async function getMessages(conversationId: string): Promise<ChatMessage[]> {
  const session = await getActiveUser();
  if (!session || !conversationId) return [];
  const svc = createServiceClient();
  if (!isSuperAdmin(session) && !(await isParticipant(svc, conversationId, session.user.id))) return [];
  const { data } = await svc
    .from("messages")
    .select("id, conversation_id, sender_id, body, created_at, deleted_at")
    .eq("conversation_id", conversationId)
    .order("created_at", { ascending: true });
  return mapMsgRows(data);
}

/**
 * Buka percakapan: verifikasi peserta, ambil pesan, DAN tandai sudah dibaca —
 * dalam satu round-trip (auth sekali). Mengurangi latensi saat membuka chat.
 */
export async function openConversation(conversationId: string): Promise<ChatMessage[]> {
  const session = await getActiveUser();
  if (!session || !conversationId) return [];
  const svc = createServiceClient();
  if (!isSuperAdmin(session) && !(await isParticipant(svc, conversationId, session.user.id))) return [];
  const { data } = await svc
    .from("messages")
    .select("id, conversation_id, sender_id, body, created_at, deleted_at")
    .eq("conversation_id", conversationId)
    .order("created_at", { ascending: true });
  await svc
    .from("conversation_participants")
    .update({ last_read_at: new Date().toISOString() })
    .eq("conversation_id", conversationId)
    .eq("profile_id", session.user.id);
  return mapMsgRows(data);
}

/** Lawan chat yang boleh dimulai (admin: anggota sekolah; guru: admin sekolah). */
export async function getChatContacts(): Promise<ChatContact[]> {
  const session = await getActiveUser();
  if (!session?.profile.institution_id) return [];
  const svc = createServiceClient();
  const q = svc
    .from("profiles")
    .select("id, full_name, role")
    .eq("institution_id", session.profile.institution_id)
    .eq("status", "active")
    .neq("id", session.user.id);
  const { data } = await q;
  const rows = (data ?? []) as { id: string; full_name: string; role: UserRole }[];
  const filtered =
    session.profile.role === "admin"
      ? rows.filter((p) => p.role === "teacher" || p.role === "admin")
      : session.profile.role === "teacher"
        ? rows.filter((p) => p.role === "admin")
        : [];
  return filtered.map((p) => ({ profile_id: p.id, full_name: p.full_name, role: p.role }));
}

export interface ChatBootstrap {
  meId: string;
  role: UserRole;
  contacts: ChatContact[];
  showContactSuperAdmin: boolean;
  showBroadcast: boolean;
  enabled: boolean;
}

/** Data awal untuk widget chat mengambang (kontak + flag sesuai peran). */
export async function getChatBootstrap(): Promise<ChatBootstrap | null> {
  const session = await getActiveUser();
  if (!session) return null;
  const role = session.profile.role;

  if (isSuperAdmin(session)) {
    return { meId: session.user.id, role, contacts: await saListAdmins(), showContactSuperAdmin: false, showBroadcast: true, enabled: true };
  }
  if (!session.profile.institution_id) {
    return { meId: session.user.id, role, contacts: [], showContactSuperAdmin: false, showBroadcast: false, enabled: false };
  }
  const contacts = await getChatContacts();
  return { meId: session.user.id, role, contacts, showContactSuperAdmin: isTenantManager(role), showBroadcast: false, enabled: true };
}

// ───────────────────────── Tulis ─────────────────────────

export async function sendMessage(conversationId: string, body: string): Promise<{ ok?: boolean; error?: string }> {
  const session = await getActiveUser();
  if (!session) return { error: "Akses ditolak" };
  const text = (body ?? "").trim();
  if (!text) return { error: "Pesan kosong" };
  if (text.length > MAX_BODY) return { error: "Pesan terlalu panjang" };

  const svc = createServiceClient();
  const sa = isSuperAdmin(session);
  if (!sa && !(await isParticipant(svc, conversationId, session.user.id)))
    return { error: "Bukan peserta percakapan" };

  // Broadcast bersifat satu arah: hanya super admin yang boleh menulis.
  const { data: conv } = await svc.from("conversations").select("jenis").eq("id", conversationId).maybeSingle();
  if (!conv) return { error: "Percakapan tidak ditemukan" };
  if (conv.jenis === "broadcast" && !sa) return { error: "Tidak dapat membalas pengumuman broadcast." };

  const { error } = await svc.from("messages").insert({ conversation_id: conversationId, sender_id: session.user.id, body: text });
  if (error) {
    console.error("sendMessage:", error);
    return { error: "Gagal mengirim pesan" };
  }
  await svc.from("conversations").update({ updated_at: new Date().toISOString() }).eq("id", conversationId);

  const { data: parts } = await svc
    .from("conversation_participants")
    .select("profile_id")
    .eq("conversation_id", conversationId)
    .neq("profile_id", session.user.id);
  const otherIds = (parts ?? []).map((p) => p.profile_id);
  if (otherIds.length) {
    const { data: profs } = await svc.from("profiles").select("id, role, institution_id").in("id", otherIds);
    await notifyMany(
      (profs ?? []).map((p) => ({
        userId: p.id,
        institutionId: p.institution_id,
        type: "message" as const,
        title: `Pesan dari ${session.profile.full_name}`,
        body: snippet(text),
        href: roleHref(p.role as UserRole),
      }))
    );
  }
  return { ok: true };
}

/**
 * Hapus pesan (soft delete): kosongkan body + set deleted_at. Hanya PENGIRIM
 * pesan, atau super admin (moderasi), yang boleh. Realtime UPDATE menyebarkan
 * placeholder ke peserta lain.
 */
export async function deleteMessage(messageId: string): Promise<{ ok?: boolean; error?: string }> {
  const session = await getActiveUser();
  if (!session || !messageId) return { error: "Akses ditolak" };

  const svc = createServiceClient();
  const { data: msg } = await svc
    .from("messages")
    .select("id, sender_id, deleted_at")
    .eq("id", messageId)
    .maybeSingle();
  if (!msg) return { error: "Pesan tidak ditemukan" };
  if (msg.deleted_at) return { ok: true }; // sudah dihapus → idempoten

  const isOwner = msg.sender_id === session.user.id;
  if (!isOwner && !isSuperAdmin(session)) return { error: "Hanya pengirim yang dapat menghapus pesan ini." };

  const { error } = await svc
    .from("messages")
    .update({ body: "", deleted_at: new Date().toISOString() })
    .eq("id", messageId);
  if (error) {
    console.error("deleteMessage:", error);
    return { error: "Gagal menghapus pesan." };
  }
  return { ok: true };
}

export async function startConversation(targetProfileId: string): Promise<{ conversationId?: string; error?: string }> {
  const session = await getActiveUser();
  if (!session) return { error: "Akses ditolak" };
  if (!targetProfileId || targetProfileId === session.user.id) return { error: "Target tidak valid" };

  const svc = createServiceClient();
  const { data: target } = await svc.from("profiles").select("id, role, institution_id").eq("id", targetProfileId).maybeSingle();
  if (!target) return { error: "Pengguna tidak ditemukan" };

  const allowed =
    isSuperAdmin(session) ||
    chatAccessAllowed(
      { role: session.profile.role, institutionId: session.profile.institution_id },
      { role: target.role as UserRole, institutionId: target.institution_id }
    );
  if (!allowed) return { error: "Tidak diizinkan memulai percakapan ini." };

  const existing = await findDm(svc, session.user.id, targetProfileId);
  if (existing) return { conversationId: existing };

  const instId =
    (target.role as UserRole) === "super_admin"
      ? session.profile.institution_id ?? null
      : session.profile.institution_id ?? target.institution_id ?? null;

  const { data: conv, error } = await svc
    .from("conversations")
    .insert({ jenis: "dm", institution_id: instId, created_by: session.user.id })
    .select("id")
    .single();
  if (error || !conv) {
    console.error("startConversation:", error);
    return { error: "Gagal membuat percakapan" };
  }
  await svc.from("conversation_participants").insert([
    { conversation_id: conv.id, profile_id: session.user.id },
    { conversation_id: conv.id, profile_id: targetProfileId },
  ]);
  return { conversationId: conv.id };
}

/** Admin → super admin (hanya admin yang boleh). Sertakan SEMUA super admin
 *  sebagai peserta agar super admin mana pun yang login bisa melihat & membalas. */
export async function contactSuperAdmin(): Promise<{ conversationId?: string; error?: string }> {
  const session = await getActiveUser();
  if (!session) return { error: "Akses ditolak" };
  if (!isTenantManager(session.profile.role)) return { error: "Hanya admin sekolah atau guru mandiri yang dapat menghubungi super admin." };

  const svc = createServiceClient();
  const { data: sus } = await svc.from("profiles").select("id").eq("role", "super_admin");
  const suIds = (sus ?? []).map((s) => s.id);
  if (suIds.length === 0) return { error: "Super admin belum tersedia." };

  // Pakai percakapan admin↔super-admin yang sudah ada bila ada, jika tidak buat baru.
  let convId: string | null = null;
  const { data: myParts } = await svc.from("conversation_participants").select("conversation_id").eq("profile_id", session.user.id);
  const myConvIds = (myParts ?? []).map((p) => p.conversation_id);
  if (myConvIds.length) {
    const { data: hit } = await svc
      .from("conversation_participants")
      .select("conversation_id")
      .in("conversation_id", myConvIds)
      .in("profile_id", suIds)
      .limit(1);
    if (hit && hit.length) convId = hit[0].conversation_id;
  }
  if (!convId) {
    const { data: conv, error } = await svc
      .from("conversations")
      .insert({ jenis: "dm", institution_id: session.profile.institution_id ?? null, created_by: session.user.id })
      .select("id")
      .single();
    if (error || !conv) {
      console.error("contactSuperAdmin:", error);
      return { error: "Gagal membuat percakapan" };
    }
    convId = conv.id;
  }

  // Pastikan admin + SEMUA super admin jadi peserta (backfill yang kurang).
  const parts = Array.from(new Set([session.user.id, ...suIds])).map((pid) => ({ conversation_id: convId as string, profile_id: pid }));
  await svc.from("conversation_participants").upsert(parts, { onConflict: "conversation_id,profile_id", ignoreDuplicates: true });
  return { conversationId: convId as string };
}

export async function markConversationRead(conversationId: string): Promise<{ ok?: boolean }> {
  const session = await getActiveUser();
  if (!session || !conversationId) return {};
  const svc = createServiceClient();
  await svc
    .from("conversation_participants")
    .update({ last_read_at: new Date().toISOString() })
    .eq("conversation_id", conversationId)
    .eq("profile_id", session.user.id);
  return { ok: true };
}

// ───────────────────────── Super admin ─────────────────────────

export async function saListAdmins(): Promise<ChatContact[]> {
  const session = await getActiveUser();
  if (!session || !isSuperAdmin(session)) return [];
  const svc = createServiceClient();
  const { data } = await svc.from("profiles").select("id, full_name, role").eq("role", "admin").eq("status", "active").order("full_name");
  return (data ?? []).map((p) => ({ profile_id: p.id, full_name: p.full_name, role: p.role as UserRole }));
}

export async function saBroadcast(body: string, target: "admins" | "all"): Promise<{ ok?: boolean; error?: string }> {
  const session = await getActiveUser();
  if (!session || !isSuperAdmin(session)) return { error: "Akses ditolak" };
  const text = (body ?? "").trim();
  if (!text) return { error: "Pesan kosong" };
  if (text.length > MAX_BODY) return { error: "Pesan terlalu panjang" };

  const svc = createServiceClient();
  const roles = target === "all" ? ["admin", "teacher"] : ["admin"];
  const { data: profs } = await svc.from("profiles").select("id, role, institution_id").in("role", roles).eq("status", "active");
  const targets = (profs ?? []) as { id: string; role: UserRole; institution_id: string | null }[];
  if (targets.length === 0) return { error: "Tidak ada penerima." };

  const { data: conv, error } = await svc
    .from("conversations")
    .insert({ jenis: "broadcast", judul: "Pengumuman Super Admin", created_by: session.user.id })
    .select("id")
    .single();
  if (error || !conv) return { error: "Gagal membuat broadcast" };

  await svc.from("conversation_participants").insert([
    { conversation_id: conv.id, profile_id: session.user.id },
    ...targets.map((t) => ({ conversation_id: conv.id, profile_id: t.id })),
  ]);
  await svc.from("messages").insert({ conversation_id: conv.id, sender_id: session.user.id, body: text });
  await notifyMany(
    targets.map((t) => ({
      userId: t.id,
      institutionId: t.institution_id,
      type: "message" as const,
      title: "Pengumuman dari Super Admin",
      body: snippet(text),
      href: roleHref(t.role),
    }))
  );
  return { ok: true };
}
