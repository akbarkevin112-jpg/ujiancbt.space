"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Card } from "@/components/ui/card";
import Button from "@/components/ui/button";
import { Input } from "@/components/ui/form-field";
import { useToast } from "@/components/ui/toast";
import { formatRupiah } from "@/lib/marketing";
import { buildWaLink } from "@/lib/whatsapp";
import { approveSubscriptionRequest, rejectSubscriptionRequest, type SubscriptionRequestItem } from "@/app/actions/platform";

const STATUS_STYLE: Record<SubscriptionRequestItem["status"], string> = {
  pending: "bg-[var(--color-warning-bg)] text-[var(--color-warning-fg)]",
  approved: "bg-[var(--color-success-bg)] text-[var(--color-success-fg)]",
  rejected: "bg-[var(--color-danger-bg)] text-[var(--color-danger-fg)]",
  canceled: "bg-[var(--color-surface)] text-[var(--color-text-muted)]",
  expired: "bg-[var(--color-surface)] text-[var(--color-text-muted)]",
};
const STATUS_LABEL: Record<SubscriptionRequestItem["status"], string> = {
  pending: "Menunggu",
  approved: "Disetujui",
  rejected: "Ditolak",
  canceled: "Dibatalkan",
  expired: "Kedaluwarsa",
};

function fmtDate(s: string): string {
  return new Date(s).toLocaleDateString("id-ID", { day: "numeric", month: "short", year: "numeric" });
}

function PendingCard({ req }: { req: SubscriptionRequestItem }) {
  const toast = useToast();
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [amount, setAmount] = useState<number>(req.amount);
  const [rejecting, setRejecting] = useState(false);
  const [reason, setReason] = useState("");

  const approve = () =>
    startTransition(async () => {
      const res = await approveSubscriptionRequest(req.id, { amount });
      if (res.error) return toast.error(res.error);
      toast.success("Paket diaktifkan & pembayaran dicatat.");
      router.refresh();
    });

  const reject = () =>
    startTransition(async () => {
      const res = await rejectSubscriptionRequest(req.id, reason);
      if (res.error) return toast.error(res.error);
      toast.success("Permintaan ditolak.");
      router.refresh();
    });

  const wa = req.adminPhone
    ? buildWaLink(req.adminPhone, `Halo ${req.requesterName ?? "Admin"} dari ${req.institutionName}, terkait permintaan langganan ${req.plan.toUpperCase()} ${req.durationMonths} bulan.`)
    : null;

  return (
    <div className="space-y-3 rounded-[var(--radius-lg)] border border-[var(--color-warning)]/30 bg-[var(--color-surface)] p-4">
      <div className="flex flex-wrap items-center gap-2">
        <span className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${STATUS_STYLE.pending}`}>Menunggu</span>
        <span className="text-sm font-bold">{req.institutionName}</span>
        <span className="text-sm text-[var(--color-text-muted)]">· {req.plan.toUpperCase()} · {req.durationMonths} bln</span>
        <span className="ml-auto text-xs text-[var(--color-text-muted)]">{fmtDate(req.createdAt)}</span>
      </div>
      <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-[var(--color-text-muted)]">
        <span>Pemohon: <b className="text-[var(--color-text)]">{req.requesterName ?? "—"}</b></span>
        <span>Nominal diajukan: <b className="text-[var(--color-text)]">{req.amount > 0 ? formatRupiah(req.amount) : "custom"}</b></span>
        {req.method && <span>Metode: {req.method}</span>}
        {req.proofUrl && (
          <a href={req.proofUrl} target="_blank" rel="noopener noreferrer" className="font-semibold text-[var(--color-primary-light)] hover:underline">Lihat bukti</a>
        )}
      </div>
      {req.note && <p className="rounded-[var(--radius-md)] bg-[var(--color-surface-light)] px-3 py-2 text-xs">{req.note}</p>}

      {rejecting ? (
        <div className="space-y-2">
          <textarea
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            rows={2}
            placeholder="Alasan penolakan (opsional, dikirim ke sekolah)"
            className="w-full rounded-[var(--radius-md)] border border-[var(--color-border-light)] bg-[var(--color-surface)] px-3 py-2 text-sm focus:border-[var(--color-primary)] focus:outline-none"
          />
          <div className="flex gap-2">
            <Button type="button" size="sm" variant="ghost" className="!text-[var(--color-danger-fg)]" loading={pending} onClick={reject}>Kirim penolakan</Button>
            <Button type="button" size="sm" variant="ghost" onClick={() => setRejecting(false)}>Batal</Button>
          </div>
        </div>
      ) : (
        <div className="flex flex-wrap items-end gap-2 border-t border-[var(--color-border)] pt-3">
          <label className="block">
            <span className="mb-1 block text-[11px] font-medium text-[var(--color-text-muted)]">Nominal diterima (Rp)</span>
            <Input type="number" min="0" value={amount} onChange={(e) => setAmount(Number(e.target.value) || 0)} className="w-40" />
          </label>
          <Button type="button" size="sm" loading={pending} onClick={approve}>Setujui &amp; Aktifkan</Button>
          <Button type="button" size="sm" variant="ghost" onClick={() => setRejecting(true)}>Tolak</Button>
          {wa && (
            <a href={wa} target="_blank" rel="noopener noreferrer" className="ml-auto text-xs font-semibold text-[var(--color-primary-light)] hover:underline">WhatsApp sekolah →</a>
          )}
        </div>
      )}
    </div>
  );
}

export default function SubscriptionRequests({ items, pendingCount }: { items: SubscriptionRequestItem[]; pendingCount: number }) {
  const pendingItems = items.filter((i) => i.status === "pending");
  const history = items.filter((i) => i.status !== "pending").slice(0, 10);

  return (
    <Card className="space-y-4">
      <div className="flex items-center justify-between gap-3">
        <div>
          <h2 className="flex items-center gap-2 text-lg font-bold">
            Permintaan Langganan
            {pendingCount > 0 && (
              <span className="rounded-full bg-[var(--color-warning-bg)] px-2 py-0.5 text-xs font-bold text-[var(--color-warning-fg)]">{pendingCount} menunggu</span>
            )}
          </h2>
          <p className="mt-1 text-sm text-[var(--color-text-muted)]">Tinjau pembayaran manual, lalu setujui untuk mengaktifkan paket otomatis.</p>
        </div>
      </div>

      {pendingItems.length === 0 ? (
        <p className="rounded-[var(--radius-md)] bg-[var(--color-surface)] px-4 py-6 text-center text-sm text-[var(--color-text-muted)]">Tidak ada permintaan menunggu.</p>
      ) : (
        <div className="space-y-3">
          {pendingItems.map((req) => (
            <PendingCard key={req.id} req={req} />
          ))}
        </div>
      )}

      {history.length > 0 && (
        <details className="rounded-[var(--radius-md)] border border-[var(--color-border)]">
          <summary className="cursor-pointer px-4 py-2 text-sm font-semibold text-[var(--color-text-muted)]">Riwayat ({history.length})</summary>
          <div className="divide-y divide-[var(--color-border)]">
            {history.map((r) => (
              <div key={r.id} className="flex flex-wrap items-center gap-2 px-4 py-2 text-sm">
                <span className={`rounded-full px-2 py-0.5 text-[11px] font-bold ${STATUS_STYLE[r.status]}`}>{STATUS_LABEL[r.status]}</span>
                <span className="font-medium">{r.institutionName}</span>
                <span className="text-xs text-[var(--color-text-muted)]">{r.plan.toUpperCase()} · {r.durationMonths} bln · {r.amount > 0 ? formatRupiah(r.amount) : "custom"}</span>
                <span className="ml-auto text-xs text-[var(--color-text-muted)]">{fmtDate(r.reviewedAt ?? r.createdAt)}</span>
              </div>
            ))}
          </div>
        </details>
      )}
    </Card>
  );
}
