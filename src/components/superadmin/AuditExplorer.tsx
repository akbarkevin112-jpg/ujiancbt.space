"use client";

import { useCallback, useEffect, useState } from "react";
import Badge from "@/components/ui/badge";
import Button from "@/components/ui/button";
import { Input, Select } from "@/components/ui/form-field";
import { Table, TableHead, TableBody, TableRow, TableCell } from "@/components/ui/table";
import { getPlatformAuditLogFull, type AuditLogEntry } from "@/app/actions/platform";
import { eventLabel, eventTone, AUDIT_EVENT_TYPES } from "./format";

const PAGE_SIZE = 50;

export default function AuditExplorer() {
  const [eventType, setEventType] = useState("");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [page, setPage] = useState(1);
  const [entries, setEntries] = useState<AuditLogEntry[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(false);

  const isoFrom = from ? new Date(`${from}T00:00:00`).toISOString() : undefined;
  const isoTo = to ? new Date(`${to}T23:59:59`).toISOString() : undefined;

  const load = useCallback(() => {
    setLoading(true);
    getPlatformAuditLogFull({ eventType: eventType || undefined, from: isoFrom, to: isoTo, page, pageSize: PAGE_SIZE })
      .then((r) => {
        setEntries(r.entries);
        setTotal(r.total);
      })
      .finally(() => setLoading(false));
  }, [eventType, isoFrom, isoTo, page]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    load();
  }, [load]);

  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const exportUrl =
    `/api/super-admin/export?type=audit` +
    (eventType ? `&eventType=${encodeURIComponent(eventType)}` : "") +
    (isoFrom ? `&from=${encodeURIComponent(isoFrom)}` : "") +
    (isoTo ? `&to=${encodeURIComponent(isoTo)}` : "");

  return (
    <div className="space-y-3">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
        <div className="flex flex-wrap items-end gap-2">
          <div>
            <label className="mb-1 block text-[11px] font-semibold uppercase tracking-wide text-[var(--color-text-muted)]">Jenis</label>
            <Select value={eventType} onChange={(e) => { setEventType(e.target.value); setPage(1); }} className="!py-2 !text-xs">
              <option value="">Semua jenis</option>
              {AUDIT_EVENT_TYPES.map((t) => (
                <option key={t} value={t}>{eventLabel(t)}</option>
              ))}
            </Select>
          </div>
          <div>
            <label className="mb-1 block text-[11px] font-semibold uppercase tracking-wide text-[var(--color-text-muted)]">Dari</label>
            <Input type="date" value={from} onChange={(e) => { setFrom(e.target.value); setPage(1); }} />
          </div>
          <div>
            <label className="mb-1 block text-[11px] font-semibold uppercase tracking-wide text-[var(--color-text-muted)]">Sampai</label>
            <Input type="date" value={to} onChange={(e) => { setTo(e.target.value); setPage(1); }} />
          </div>
        </div>
        <a
          href={exportUrl}
          className="inline-flex items-center justify-center rounded-[var(--radius-lg)] border border-[var(--color-border)] bg-[var(--color-surface-light)] px-4 py-2 text-sm font-semibold text-[var(--color-text)] transition-colors hover:border-[var(--color-accent-light)]"
        >
          Ekspor CSV
        </a>
      </div>

      <p className="text-xs text-[var(--color-text-muted)]">{total.toLocaleString("id-ID")} kejadian</p>

      <Table>
        <TableHead>
          <TableCell header>Waktu</TableCell>
          <TableCell header>Jenis</TableCell>
          <TableCell header>Sekolah</TableCell>
          <TableCell header>Aktor</TableCell>
        </TableHead>
        <TableBody>
          {entries.map((e) => (
            <TableRow key={e.id}>
              <TableCell className="whitespace-nowrap text-xs text-[var(--color-text-muted)]">
                {new Date(e.createdAt).toLocaleString("id-ID", { dateStyle: "short", timeStyle: "short" })}
              </TableCell>
              <TableCell><Badge variant={eventTone(e.eventType)}>{eventLabel(e.eventType)}</Badge></TableCell>
              <TableCell className="text-sm">{e.institutionName ?? <span className="text-[var(--color-text-muted)]">—</span>}</TableCell>
              <TableCell className="text-sm">{e.actorName ?? <span className="text-[var(--color-text-muted)]">—</span>}</TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>

      {loading && <p className="py-4 text-center text-xs text-[var(--color-text-muted)]">Memuat…</p>}
      {!loading && entries.length === 0 && (
        <p className="py-10 text-center text-sm text-[var(--color-text-muted)]">Tidak ada kejadian yang cocok.</p>
      )}

      {totalPages > 1 && (
        <div className="mt-2 flex items-center justify-between">
          <Button variant="secondary" size="sm" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>← Sebelumnya</Button>
          <span className="text-xs text-[var(--color-text-muted)]">Halaman {page} / {totalPages}</span>
          <Button variant="secondary" size="sm" disabled={page >= totalPages} onClick={() => setPage((p) => p + 1)}>Berikutnya →</Button>
        </div>
      )}
    </div>
  );
}
