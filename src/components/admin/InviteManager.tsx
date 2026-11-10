"use client";

import TutorialLink from "@/components/tutorial/TutorialLink";
import { useState } from "react";
import Button from "@/components/ui/button";
import { Card } from "@/components/ui/card";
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

function statusOf(inv: InviteRow): { label: string; cls: string; live: boolean } {
  if (inv.reusable) return { label: "Permanen", cls: "bg-[var(--color-success-bg)] text-[var(--color-success-fg)]", live: true };
  if (inv.used_at) return { label: "Terpakai", cls: "bg-[var(--color-neutral-bg)] text-[var(--color-neutral-fg)]", live: false };
  if (inv.expires_at && new Date(inv.expires_at).getTime() < Date.now())
    return { label: "Kedaluwarsa", cls: "bg-[var(--color-danger-bg)] text-[var(--color-danger-fg)]", live: false };
  return { label: "Aktif", cls: "bg-[var(--color-success-bg)] text-[var(--color-success-fg)]", live: true };
}

export default function InviteManager({ initial }: { initial: InviteRow[] }) {
  const toast = useToast();
  const [invites, setInvites] = useState<InviteRow[]>(initial);
  const [creating, setCreating] = useState<"permanen" | "sekali" | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [clearing, setClearing] = useState(false);
  const [pendingRevoke, setPendingRevoke] = useState<InviteRow | null>(null);
  const [revoking, setRevoking] = useState(false);
  const [copied, setCopied] = useState<string | null>(null);

  const finishedCount = invites.filter((i) => !statusOf(i).live).length;

  async function handleCreate(reusable: boolean) {
    setCreating(reusable ? "permanen" : "sekali");
    const res = await createTeacherInvite({ reusable });
    setCreating(null);
    if (res.error || !res.token) {
      toast.error(res.error ?? "Gagal membuat undangan.");
      return;
    }
    const token = res.token;
    try {
      await navigator.clipboard.writeText(inviteLink(token));
    } catch {
      /* clipboard tak tersedia */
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
    toast.success(
      reusable
        ? "Link permanen dibuat & disalin. Bisa dipakai banyak guru sampai dicabut."
        : "Link sekali pakai (14 hari) dibuat & disalin."
    );
  }

  async function copyLink(token: string) {
    await navigator.clipboard.writeText(inviteLink(token));
    setCopied(token);
    window.setTimeout(() => setCopied(null), 1500);
  }

  async function deleteFinished(inv: InviteRow) {
    setBusy(inv.id);
    const res = await revokeTeacherInvite(inv.id);
    setBusy(null);
    if (res.error) toast.error(res.error);
    else {
      setInvites((prev) => prev.filter((i) => i.id !== inv.id));
      toast.success("Link dihapus.");
    }
  }

  async function handleClear() {
    setClearing(true);
    const res = await clearFinishedInvites();
    setClearing(false);
    if (res.error) toast.error(res.error);
    else {
      setInvites((prev) => prev.filter((i) => statusOf(i).live));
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
      toast.success("Undangan dicabut.");
    }
    setPendingRevoke(null);
  }

  return (
    <Card className="mb-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h2 className="text-lg font-bold">Undang Guru</h2>
          <p className="mt-1 max-w-xl text-sm text-[var(--color-text-muted)]">
            Buat link undangan lalu bagikan ke guru — mereka langsung gabung tanpa approval.
            <strong> Link permanen</strong> bisa dipakai banyak guru sampai kamu cabut; link sekali pakai berlaku 14 hari.
          </p>
          <div className="mt-2"><TutorialLink id="E1" label="Panduan admin sekolah" /></div>
        </div>
        <div className="flex shrink-0 flex-col items-stretch gap-2">
          <Button onClick={() => handleCreate(true)} loading={creating === "permanen"}>
            + Buat Link Permanen
          </Button>
          <Button variant="secondary" size="sm" onClick={() => handleCreate(false)} loading={creating === "sekali"}>
            Sekali pakai (14 hari)
          </Button>
        </div>
      </div>

      {finishedCount > 0 && (
        <div className="mt-4 flex items-center justify-end">
          <Button variant="ghost" size="sm" onClick={handleClear} loading={clearing} className="!text-[var(--color-text-muted)]">
            🧹 Bersihkan {finishedCount} link tak terpakai
          </Button>
        </div>
      )}

      {invites.length > 0 && (
        <div className="mt-4 space-y-2">
          {invites.map((inv) => {
            const st = statusOf(inv);
            return (
              <div key={inv.id} className="flex flex-wrap items-center gap-3 rounded-[var(--radius-lg)] border border-[var(--color-border)] bg-[var(--color-surface)] p-3">
                <span className={`rounded-full px-2.5 py-1 text-xs font-bold ${st.cls}`}>{st.label}</span>
                <span className="flex-1 truncate font-mono text-xs text-[var(--color-text-muted)]">
                  {st.live ? inviteLink(inv.token) : `••••${inv.token.slice(-6)}`}
                </span>
                <span className="text-xs text-[var(--color-text-muted)]">
                  {inv.reusable
                    ? `Berlaku selamanya${inv.redeemed_count > 0 ? ` · dipakai ${inv.redeemed_count} guru` : ""}`
                    : inv.expires_at
                      ? `Berlaku s/d ${new Date(inv.expires_at).toLocaleDateString("id-ID")}`
                      : "—"}
                </span>
                {st.live ? (
                  <>
                    <Button variant="secondary" size="sm" onClick={() => copyLink(inv.token)}>
                      {copied === inv.token ? "Tersalin ✓" : "Salin Link"}
                    </Button>
                    <Button variant="ghost" size="sm" className="!text-[var(--color-danger-fg)]" onClick={() => setPendingRevoke(inv)}>
                      Cabut
                    </Button>
                  </>
                ) : (
                  <Button
                    variant="ghost"
                    size="sm"
                    className="!text-[var(--color-danger-fg)]"
                    loading={busy === inv.id}
                    onClick={() => deleteFinished(inv)}
                  >
                    Hapus
                  </Button>
                )}
              </div>
            );
          })}
        </div>
      )}

      <ConfirmDialog
        open={pendingRevoke !== null}
        title={pendingRevoke?.reusable ? "Cabut link permanen ini?" : "Cabut undangan ini?"}
        description={
          pendingRevoke?.reusable
            ? "Link ini tidak akan bisa dipakai guru mana pun lagi."
            : "Link undangan ini tidak akan bisa dipakai lagi."
        }
        confirmLabel="Ya, Cabut"
        tone="danger"
        loading={revoking}
        onConfirm={confirmRevoke}
        onCancel={() => setPendingRevoke(null)}
      />
    </Card>
  );
}
