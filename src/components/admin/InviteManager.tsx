"use client";

import { useState } from "react";
import Button from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { useToast } from "@/components/ui/toast";
import ConfirmDialog from "@/components/ui/confirm-dialog";
import { createTeacherInvite, revokeTeacherInvite, type InviteRow } from "@/app/actions/invites";

function inviteLink(token: string) {
  const origin = typeof window === "undefined" ? "" : window.location.origin;
  return `${origin}/join?token=${token}`;
}

function statusOf(inv: InviteRow): { label: string; cls: string } {
  if (inv.used_at) return { label: "Terpakai", cls: "bg-[var(--color-neutral-bg)] text-[var(--color-neutral-fg)]" };
  if (new Date(inv.expires_at).getTime() < Date.now()) return { label: "Kedaluwarsa", cls: "bg-[var(--color-danger-bg)] text-[var(--color-danger-fg)]" };
  return { label: "Aktif", cls: "bg-[var(--color-success-bg)] text-[var(--color-success-fg)]" };
}

export default function InviteManager({ initial }: { initial: InviteRow[] }) {
  const toast = useToast();
  const [invites, setInvites] = useState<InviteRow[]>(initial);
  const [creating, setCreating] = useState(false);
  const [pendingRevoke, setPendingRevoke] = useState<InviteRow | null>(null);
  const [revoking, setRevoking] = useState(false);
  const [copied, setCopied] = useState<string | null>(null);

  async function handleCreate() {
    setCreating(true);
    const res = await createTeacherInvite();
    setCreating(false);
    if (res.error || !res.token) {
      toast.error(res.error ?? "Gagal membuat undangan.");
      return;
    }
    const link = inviteLink(res.token);
    try { await navigator.clipboard.writeText(link); } catch {}
    setInvites((prev) => [
      { id: `tmp-${res.token}`, token: res.token!, email: null, expires_at: new Date(Date.now() + 14 * 86400000).toISOString(), used_at: null, created_at: new Date().toISOString() },
      ...prev,
    ]);
    toast.success("Link undangan dibuat & disalin. Bagikan ke guru (mis. via WhatsApp).");
  }

  async function copyLink(token: string) {
    await navigator.clipboard.writeText(inviteLink(token));
    setCopied(token);
    window.setTimeout(() => setCopied(null), 1500);
  }

  async function confirmRevoke() {
    if (!pendingRevoke) return;
    setRevoking(true);
    const res = await revokeTeacherInvite(pendingRevoke.id);
    setRevoking(false);
    if (res.error) { toast.error(res.error); }
    else { setInvites((prev) => prev.filter((i) => i.id !== pendingRevoke.id)); toast.success("Undangan dicabut."); }
    setPendingRevoke(null);
  }

  return (
    <Card className="mb-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-lg font-bold">Undang Guru</h2>
          <p className="mt-1 text-sm text-[var(--color-text-muted)]">
            Buat link undangan, lalu bagikan ke guru. Mereka langsung gabung ke sekolah Anda — tanpa perlu approval.
          </p>
        </div>
        <Button onClick={handleCreate} loading={creating} className="shrink-0">+ Buat Link Undangan</Button>
      </div>

      {invites.length > 0 && (
        <div className="mt-5 space-y-2">
          {invites.map((inv) => {
            const st = statusOf(inv);
            const active = st.label === "Aktif";
            return (
              <div key={inv.id} className="flex flex-wrap items-center gap-3 rounded-[var(--radius-lg)] border border-[var(--color-border)] bg-[var(--color-surface)] p-3">
                <span className={`rounded-full px-2.5 py-1 text-xs font-bold ${st.cls}`}>{st.label}</span>
                <span className="flex-1 truncate font-mono text-xs text-[var(--color-text-muted)]">
                  {active ? inviteLink(inv.token) : `••••${inv.token.slice(-6)}`}
                </span>
                <span className="text-xs text-[var(--color-text-muted)]">
                  Berlaku s/d {new Date(inv.expires_at).toLocaleDateString("id-ID")}
                </span>
                {active && (
                  <>
                    <Button variant="secondary" size="sm" onClick={() => copyLink(inv.token)}>
                      {copied === inv.token ? "Tersalin ✓" : "Salin Link"}
                    </Button>
                    <Button variant="ghost" size="sm" className="!text-[var(--color-danger-fg)]" onClick={() => setPendingRevoke(inv)}>
                      Cabut
                    </Button>
                  </>
                )}
              </div>
            );
          })}
        </div>
      )}

      <ConfirmDialog
        open={pendingRevoke !== null}
        title="Cabut undangan ini?"
        description="Link undangan ini tidak akan bisa dipakai lagi."
        confirmLabel="Ya, Cabut"
        tone="danger"
        loading={revoking}
        onConfirm={confirmRevoke}
        onCancel={() => setPendingRevoke(null)}
      />
    </Card>
  );
}
