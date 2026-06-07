import Link from "next/link";
import { Card } from "@/components/ui/card";
import Badge from "@/components/ui/badge";
import { eventLabel, eventTone, relativeTime } from "./format";
import type { AuditLogEntry } from "@/app/actions/platform";

export default function AuditLogPanel({ entries }: { entries: AuditLogEntry[] }) {
  return (
    <Card padding="sm">
      <div className="mb-3 flex items-center justify-between">
        <h2 className="text-sm font-bold">Aktivitas Terbaru</h2>
        <Link href="/super-admin/audit" className="text-xs font-semibold text-[var(--color-accent-fg)] hover:underline">
          Lihat semua →
        </Link>
      </div>
      {entries.length === 0 ? (
        <p className="py-6 text-center text-xs text-[var(--color-text-muted)]">Belum ada aktivitas tercatat.</p>
      ) : (
        <ul className="divide-y divide-[var(--color-border)]">
          {entries.map((e) => (
            <li key={e.id} className="flex items-center justify-between gap-3 py-2.5">
              <div className="flex min-w-0 items-center gap-2.5">
                <Badge variant={eventTone(e.eventType)}>{eventLabel(e.eventType)}</Badge>
                <span className="truncate text-sm">
                  {e.institutionName ? (
                    <span className="font-medium">{e.institutionName}</span>
                  ) : (
                    <span className="text-[var(--color-text-muted)]">—</span>
                  )}
                  {e.actorName && <span className="text-[var(--color-text-muted)]"> · oleh {e.actorName}</span>}
                </span>
              </div>
              <span className="shrink-0 text-[11px] text-[var(--color-text-muted)]">{relativeTime(e.createdAt)}</span>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}
