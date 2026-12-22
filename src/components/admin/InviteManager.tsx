"use client";

import { useState, useSyncExternalStore } from "react";
import Button from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import Icon from "@/components/ui/icon";
import { useToast } from "@/components/ui/toast";
import ConfirmDialog from "@/components/ui/confirm-dialog";
import {
  createTeacherInvite,
  revokeTeacherInvite,
  clearFinishedInvites,
  type InviteRow,
} from "@/app/actions/invites";

function inviteLink(token: string) {
  const origin = typeof window === "undefined" ? "" : window.location.origin;
  return `${origin}/join?token=${token}`;
}

/** Tampilan link tanpa https:// supaya ringkas dibaca. `host` kosong saat render server. */
function shortLink(token: string, host: string) {
  return `${host}/join?token=${token}`;
}

const noopSubscribe = () => () => {};
/** Host situs (mis. ujiancbt.space); "" saat render server agar hidrasi cocok. */
function useHost() {
  return useSyncExternalStore(noopSubscribe, () => window.location.host, () => "");
}

const dateFmt = new Intl.DateTimeFormat("id-ID", { timeZone: "Asia/Jakarta", day: "numeric", month: "short", year: "numeric" });

type InviteState = "aktif" | "terpakai" | "kedaluwarsa";

function stateOf(inv: InviteRow): InviteState {
  if (inv.reusable) return "aktif";
  if (inv.used_at) return "terpakai";
  if (inv.expires_at && new Date(inv.expires_at).getTime() < Date.now()) return "kedaluwarsa";
  return "aktif";
}

const STATE_LABEL: Record<InviteState, string> = { aktif: "Aktif", terpakai: "Terpakai", kedaluwarsa: "Kedaluwarsa" };

export default function InviteManager({ initial }: { initial: InviteRow[] }) {
  const host = useHost();
  const toast = useToast();
  const [invites, setInvites] = useState<InviteRow[]>(initial);
  const [creating, setCreating] = useState<"permanen" | "sekali" | "ganti" | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [clearing, setClearing] = useState(false);
  const [pendingRevoke, setPendingRevoke] = useState<InviteRow | null>(null);
  const [replaceOpen, setReplaceOpen] = useState(false);
  const [revoking, setRevoking] = useState(false);
  const [copied, setCopied] = useState<string | null>(null);

  // Link sekolah = link permanen terbaru. Link permanen lain (jarang) ikut daftar di bawah.
  const schoolLink = invites.find((i) => i.reusable) ?? null;
  const others = invites.filter((i) => i !== schoolLink);
  const finishedCount = invites.filter((i) => stateOf(i) !== "aktif").length;

  async function create(reusable: boolean, copy = true): Promise<string | null> {
    const res = await createTeacherInvite({ reusable });
    if (res.error || !res.token) {
      toast.error(res.error ?? "Gagal membuat undangan.");
      return null;
    }
    const token = res.token;
    if (copy) {
      try {
        await navigator.clipboard.writeText(inviteLink(token));
      } catch {
        /* clipboard tak tersedia */
      }
    }
    setInvites((prev) => [
      {
        id: `tmp-${token}`,
        token,
        email: null,
        expires_at: reusable ? null : new Date(Date.now() + 14 * 86400000).toISOString(),
        used_at: null,
        reusable,
        redeemed_count: 0,
        created_at: new Date().toISOString(),
      },
      ...prev,
    ]);
    return token;
  }

  async function handleCreate(reusable: boolean) {
    setCreating(reusable ? "permanen" : "sekali");
    const token = await create(reusable);
    setCreating(null);
    if (token) {
      toast.success(
        reusable
          ? "Link sekolah dibuat & disalin. Bisa dipakai banyak guru sampai dicabut."
          : "Link sekali pakai (14 hari) dibuat & disalin."
      );
    }
  }

  async function copyLink(token: string) {
    try {
      await navigator.clipboard.writeText(inviteLink(token));
      setCopied(token);
      window.setTimeout(() => setCopied(null), 1500);
    } catch {
      toast.error("Tidak bisa menyalin. Salin link secara manual.");
    }
  }

  async function deleteFinished(inv: InviteRow) {
    setBusy(inv.id);
    const res = await revokeTeacherInvite(inv.id);
    setBusy(null);
    if (res.error) toast.error(res.error);
    else setInvites((prev) => prev.filter((i) => i.id !== inv.id));
  }

  async function handleClear() {
    setClearing(true);
    const res = await clearFinishedInvites();
    setClearing(false);
    if (res.error) toast.error(res.error);
    else {
      setInvites((prev) => prev.filter((i) => stateOf(i) === "aktif"));
      toast.success(`${res.deleted ?? 0} link tak terpakai dibersihkan.`);
    }
  }

  async function confirmRevoke() {
    if (!pendingRevoke) return;
    setRevoking(true);
    const res = await revokeTeacherInvite(pendingRevoke.id);
    setRevoking(false);
    if (res.error) toast.error(res.error);
    else {
      setInvites((prev) => prev.filter((i) => i.id !== pendingRevoke.id));
      toast.success("Link dicabut.");
    }
    setPendingRevoke(null);
  }

  /** Link sekolah bocor: cabut yang lama, buat yang baru, salin. */
  async function confirmReplace() {
    if (!schoolLink) return;
    setCreating("ganti");
    const res = await revokeTeacherInvite(schoolLink.id);
    if (res.error) {
      setCreating(null);
      toast.error(res.error);
      return;
    }
    setInvites((prev) => prev.filter((i) => i.id !== schoolLink.id));
    const token = await create(true);
    setCreating(null);
    setReplaceOpen(false);
    if (token) toast.success("Link lama dicabut. Link sekolah baru sudah disalin.");
  }

  return (
    <Card>
      <h2 className="text-lg font-semibold">Undang guru</h2>

      {schoolLink ? (
        <div className="mt-3.5 flex flex-wrap items-center gap-3 rounded-[var(--radius-md)] border border-[var(--color-border-light)] px-4 py-3.5">
          <div className="min-w-0 flex-[1_1_320px]">
            <span className="block text-[13px] text-[var(--color-text-muted)]">
              Link undangan sekolah · bisa dipakai banyak guru
              {schoolLink.redeemed_count > 0 ? ` · sudah dipakai ${schoolLink.redeemed_count} guru` : ""}
            </span>
            <span className="block break-all font-mono text-[15px] font-semibold sm:text-[17px]">{shortLink(schoolLink.token, host)}</span>
          </div>
          <Button onClick={() => copyLink(schoolLink.token)} icon={<Icon name={copied === schoolLink.token ? "check" : "copy"} size={16} />}>
            {copied === schoolLink.token ? "Tersalin" : "Salin link"}
          </Button>
        </div>
      ) : (
        <div className="mt-3.5 flex flex-wrap items-center justify-between gap-3 rounded-[var(--radius-md)] border border-dashed border-[var(--color-border-light)] px-4 py-3.5">
          <p className="min-w-0 flex-[1_1_320px] text-sm text-[var(--color-text-muted)]">
            Buat satu link untuk sekolah, lalu bagikan di grup guru. Guru yang daftar lewat link ini langsung aktif.
          </p>
          <Button onClick={() => handleCreate(true)} loading={creating === "permanen"}>
            Buat link sekolah
          </Button>
        </div>
      )}

      <p className="mt-2.5 text-sm text-[var(--color-text-muted)]">
        Untuk satu orang saja?{" "}
        <button
          type="button"
          onClick={() => handleCreate(false)}
          disabled={creating !== null}
          className="font-medium text-[var(--color-primary-light)] hover:underline disabled:opacity-60"
        >
          {creating === "sekali" ? "Membuat…" : "Buat link sekali pakai"}
        </button>{" "}
        (berlaku 14 hari).
        {schoolLink && (
          <>
            {" "}
            Link bocor?{" "}
            <button
              type="button"
              onClick={() => setReplaceOpen(true)}
              className="text-[var(--color-danger-fg)] hover:underline"
            >
              Cabut dan ganti link sekolah
            </button>
            .
          </>
        )}
      </p>

      {others.length > 0 && (
        <details className="group mt-3">
          <summary className="inline-flex cursor-pointer list-none items-center gap-1.5 text-sm font-medium [&::-webkit-details-marker]:hidden">
            <Icon name="chevd" size={14} className="transition-transform group-open:rotate-180" />
            Link lainnya <span className="font-normal text-[var(--color-text-muted)]">{others.length}</span>
          </summary>
          <ul className="mt-2">
            {others.map((inv) => {
              const st = stateOf(inv);
              const meta = inv.reusable
                ? `permanen${inv.redeemed_count > 0 ? ` · dipakai ${inv.redeemed_count} guru` : ""}`
                : st === "terpakai"
                  ? `terpakai${inv.used_at ? ` ${dateFmt.format(new Date(inv.used_at))}` : ""}`
                  : inv.expires_at
                    ? `${st === "kedaluwarsa" ? "berakhir" : "berlaku sampai"} ${dateFmt.format(new Date(inv.expires_at))}`
                    : "—";
              return (
                <li
                  key={inv.id}
                  className="flex flex-wrap items-center gap-x-4 gap-y-2 border-t border-[var(--color-border)] py-2.5"
                >
                  <span className="min-w-0 flex-[1_1_260px] break-all font-mono text-sm">
                    {st === "aktif" ? shortLink(inv.token, host) : `••••${inv.token.slice(-6)}`}
                  </span>
                  <span className="flex-[1_1_180px] text-sm text-[var(--color-text-muted)]">{meta}</span>
                  <span
                    className={
                      st === "aktif"
                        ? "text-sm text-[var(--color-info-fg)]"
                        : "text-sm text-[var(--color-text-muted)]"
                    }
                  >
                    {STATE_LABEL[st]}
                  </span>
                  <span className="inline-flex min-w-[8rem] justify-end gap-1.5">
                    {st === "aktif" ? (
                      <>
                        <Button size="sm" variant="secondary" onClick={() => copyLink(inv.token)}>
                          {copied === inv.token ? "Tersalin" : "Salin"}
                        </Button>
                        <Button
                          size="sm"
                          variant="ghost"
                          className="text-[var(--color-danger-fg)]!"
                          onClick={() => setPendingRevoke(inv)}
                        >
                          Cabut
                        </Button>
                      </>
                    ) : (
                      <Button
                        size="sm"
                        variant="ghost"
                        className="text-[var(--color-text-muted)]!"
                        loading={busy === inv.id}
                        onClick={() => deleteFinished(inv)}
                      >
                        Hapus
                      </Button>
                    )}
                  </span>
                </li>
              );
            })}
          </ul>
          {finishedCount > 1 && (
            <button
              type="button"
              onClick={handleClear}
              disabled={clearing}
              className="mt-1 text-sm text-[var(--color-text-muted)] hover:underline disabled:opacity-60"
            >
              {clearing ? "Membersihkan…" : `Bersihkan ${finishedCount} link yang sudah tidak berlaku`}
            </button>
          )}
        </details>
      )}

      <ConfirmDialog
        open={pendingRevoke !== null}
        title={pendingRevoke?.reusable ? "Cabut link permanen ini?" : "Cabut undangan ini?"}
        description={
          pendingRevoke?.reusable
            ? "Link ini tidak akan bisa dipakai guru mana pun lagi."
            : "Link undangan ini tidak akan bisa dipakai lagi."
        }
        confirmLabel="Ya, cabut"
        tone="danger"
        loading={revoking}
        onConfirm={confirmRevoke}
        onCancel={() => setPendingRevoke(null)}
      />
      <ConfirmDialog
        open={replaceOpen}
        title="Cabut dan ganti link sekolah?"
        description="Link lama langsung tidak bisa dipakai. Guru yang sudah bergabung tetap aktif. Link baru otomatis disalin untuk dibagikan ulang."
        confirmLabel="Ya, ganti link"
        tone="danger"
        loading={creating === "ganti"}
        onConfirm={confirmReplace}
        onCancel={() => setReplaceOpen(false)}
      />
    </Card>
  );
}
