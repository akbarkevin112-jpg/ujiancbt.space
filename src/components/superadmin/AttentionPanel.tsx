"use client";

import { useState } from "react";
import { Card } from "@/components/ui/card";
import Badge from "@/components/ui/badge";
import Button from "@/components/ui/button";
import { useToast } from "@/components/ui/toast";
import { extendTrial, type PlatformAlerts } from "@/app/actions/platform";

export default function AttentionPanel({ alerts }: { alerts: PlatformAlerts }) {
  const toast = useToast();
  const [busy, setBusy] = useState<string | null>(null);

  const hasTrials = alerts.trialsExpiring.length > 0;
  const hasQuota = alerts.nearQuota.length > 0;
  const hasPending = alerts.pendingTeachers > 0;

  if (!hasTrials && !hasQuota && !hasPending) return null;

  async function quickExtend(id: string) {
    setBusy(id);
    const res = await extendTrial(id, 30);
    setBusy(null);
    if (res.error) toast.error(res.error);
    else toast.success("Trial diperpanjang 30 hari.");
  }

  return (
    <Card padding="sm" className="border-[var(--color-warning-fg)]/30 bg-[var(--color-warning-bg)]/30">
      <div className="mb-3 flex items-center gap-2">
        <span aria-hidden className="text-base">⚠️</span>
        <h2 className="text-sm font-bold">Perlu Perhatian</h2>
      </div>

      <div className="grid gap-4 md:grid-cols-3">
        {/* Trial mau habis */}
        <div>
          <div className="mb-2 flex items-center gap-2">
            <span className="text-xs font-semibold uppercase tracking-wider text-[var(--color-text-muted)]">Trial Berakhir ≤3 Hari</span>
            {hasTrials && <Badge variant="warning">{alerts.trialsExpiring.length}</Badge>}
          </div>
          {hasTrials ? (
            <ul className="space-y-2">
              {alerts.trialsExpiring.slice(0, 5).map((i) => (
                <li key={i.id} className="flex items-center justify-between gap-2 rounded-[var(--radius-md)] bg-[var(--color-surface)] px-2.5 py-1.5">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium">{i.nama}</p>
                    <p className="text-[11px] text-[var(--color-text-muted)]">
                      {i.trialDaysLeft <= 0 ? "habis hari ini" : `${i.trialDaysLeft} hari lagi`}
                    </p>
                  </div>
                  <Button size="sm" variant="secondary" loading={busy === i.id} onClick={() => quickExtend(i.id)}>
                    +30h
                  </Button>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-xs text-[var(--color-text-muted)]">Tidak ada.</p>
          )}
        </div>

        {/* Mendekati kuota */}
        <div>
          <div className="mb-2 flex items-center gap-2">
            <span className="text-xs font-semibold uppercase tracking-wider text-[var(--color-text-muted)]">Mendekati Kuota</span>
            {hasQuota && <Badge variant="danger">{alerts.nearQuota.length}</Badge>}
          </div>
          {hasQuota ? (
            <ul className="space-y-2">
              {alerts.nearQuota.slice(0, 5).map((q) => (
                <li key={q.institution.id} className="rounded-[var(--radius-md)] bg-[var(--color-surface)] px-2.5 py-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <p className="truncate text-sm font-medium">{q.institution.nama}</p>
                    <span className="shrink-0 text-xs font-semibold text-[var(--color-danger-fg)]">{q.pct}%</span>
                  </div>
                  <p className="text-[11px] text-[var(--color-text-muted)]">
                    {q.activeNow.toLocaleString("id-ID")} / {q.max.toLocaleString("id-ID")} peserta aktif
                  </p>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-xs text-[var(--color-text-muted)]">Semua aman.</p>
          )}
        </div>

        {/* Guru pending */}
        <div>
          <div className="mb-2 flex items-center gap-2">
            <span className="text-xs font-semibold uppercase tracking-wider text-[var(--color-text-muted)]">Guru Menunggu Approval</span>
          </div>
          {hasPending ? (
            <div className="rounded-[var(--radius-md)] bg-[var(--color-surface)] px-3 py-2.5">
              <p className="font-display text-2xl font-bold text-[var(--color-warning-fg)]">{alerts.pendingTeachers}</p>
              <p className="text-[11px] text-[var(--color-text-muted)]">
                guru menunggu di-approve admin sekolah masing-masing.
              </p>
            </div>
          ) : (
            <p className="text-xs text-[var(--color-text-muted)]">Tidak ada antrean.</p>
          )}
        </div>
      </div>
    </Card>
  );
}
