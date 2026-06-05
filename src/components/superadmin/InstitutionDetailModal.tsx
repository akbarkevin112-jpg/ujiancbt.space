"use client";

import Modal from "@/components/ui/modal";
import Badge from "@/components/ui/badge";
import Button from "@/components/ui/button";
import { eventLabel, eventTone, relativeTime } from "./format";
import type { InstitutionDetail, PlatformInstitution } from "@/app/actions/platform";

function statusVariant(s: string): "success" | "warning" | "danger" | "neutral" | "info" {
  if (s === "active" || s === "founding_free") return "success";
  if (s === "trial") return "info";
  if (s === "suspended" || s === "canceled" || s === "rejected") return "danger";
  if (s === "past_due" || s === "pending") return "warning";
  return "neutral";
}

function MemberRow({ name, email, phone, status, examCount }: InstitutionDetail["teachers"][number]) {
  return (
    <li className="flex items-center justify-between gap-2 rounded-[var(--radius-md)] bg-[var(--color-surface)] px-3 py-2">
      <div className="min-w-0">
        <p className="truncate text-sm font-medium">{name}</p>
        <p className="truncate text-[11px] text-[var(--color-text-muted)]">
          {email || "email —"}
          {phone ? ` · ${phone}` : ""}
        </p>
      </div>
      <div className="flex shrink-0 items-center gap-2">
        {typeof examCount === "number" && (
          <span className="text-[11px] text-[var(--color-text-muted)]">{examCount} ujian</span>
        )}
        <Badge variant={statusVariant(status)}>{status}</Badge>
      </div>
    </li>
  );
}

export default function InstitutionDetailModal({
  base,
  detail,
  loading,
  onClose,
}: {
  base: PlatformInstitution | null;
  detail: InstitutionDetail | null;
  loading: boolean;
  onClose: () => void;
}) {
  return (
    <Modal
      open={base !== null}
      onClose={onClose}
      size="lg"
      title={base?.nama ?? "Detail Sekolah"}
      description={base ? `${base.effectivePlanLabel} · ${base.slug ? `/${base.slug}` : "tanpa slug"}` : undefined}
    >
      {loading || !detail ? (
        <div className="py-10 text-center text-sm text-[var(--color-text-muted)]">Memuat detail…</div>
      ) : (
        <div className="max-h-[70vh] space-y-5 overflow-y-auto pr-1">
          {/* Ringkasan penggunaan */}
          <div className="grid grid-cols-3 gap-2">
            <div className="rounded-[var(--radius-md)] border border-[var(--color-border)] p-3 text-center">
              <p className="font-display text-xl font-bold">{detail.usage.activeNow.toLocaleString("id-ID")}</p>
              <p className="text-[11px] text-[var(--color-text-muted)]">aktif sekarang</p>
            </div>
            <div className="rounded-[var(--radius-md)] border border-[var(--color-border)] p-3 text-center">
              <p className="font-display text-xl font-bold">{detail.usage.sessionsWeek.toLocaleString("id-ID")}</p>
              <p className="text-[11px] text-[var(--color-text-muted)]">sesi minggu ini</p>
            </div>
            <div className="rounded-[var(--radius-md)] border border-[var(--color-border)] p-3 text-center">
              <p className="font-display text-xl font-bold">{detail.usage.sessionsTotal.toLocaleString("id-ID")}</p>
              <p className="text-[11px] text-[var(--color-text-muted)]">total sesi</p>
            </div>
          </div>

          {/* Meta */}
          <div className="flex flex-wrap items-center gap-2 text-xs text-[var(--color-text-muted)]">
            <Badge variant={statusVariant(detail.status)}>{detail.status}</Badge>
            <span>Kuota maks {detail.maxConcurrentStudents.toLocaleString("id-ID")} peserta</span>
            <span>·</span>
            <span>Daftar {new Date(detail.createdAt).toLocaleDateString("id-ID")}</span>
            {detail.trialEndsAt && (
              <>
                <span>·</span>
                <span>Trial s/d {new Date(detail.trialEndsAt).toLocaleDateString("id-ID")}</span>
              </>
            )}
          </div>

          {/* Admin */}
          <section>
            <h3 className="mb-2 text-xs font-semibold uppercase tracking-wider text-[var(--color-text-muted)]">
              Admin ({detail.admins.length})
            </h3>
            {detail.admins.length > 0 ? (
              <ul className="space-y-1.5">
                {detail.admins.map((a) => (
                  <MemberRow key={a.id} {...a} />
                ))}
              </ul>
            ) : (
              <p className="text-xs text-[var(--color-text-muted)]">Belum ada admin.</p>
            )}
          </section>

          {/* Guru */}
          <section>
            <h3 className="mb-2 text-xs font-semibold uppercase tracking-wider text-[var(--color-text-muted)]">
              Guru ({detail.teachers.length})
            </h3>
            {detail.teachers.length > 0 ? (
              <ul className="space-y-1.5">
                {detail.teachers.map((t) => (
                  <MemberRow key={t.id} {...t} />
                ))}
              </ul>
            ) : (
              <p className="text-xs text-[var(--color-text-muted)]">Belum ada guru.</p>
            )}
          </section>

          {/* Ujian terbaru */}
          <section>
            <h3 className="mb-2 text-xs font-semibold uppercase tracking-wider text-[var(--color-text-muted)]">
              Ujian Terbaru
            </h3>
            {detail.recentExams.length > 0 ? (
              <ul className="space-y-1.5">
                {detail.recentExams.map((e) => (
                  <li key={e.id} className="flex items-center justify-between gap-2 rounded-[var(--radius-md)] bg-[var(--color-surface)] px-3 py-2">
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium">{e.mapel}</p>
                      <p className="text-[11px] text-[var(--color-text-muted)]">
                        {e.kategori ? e.kategori.toUpperCase() : "—"} · {new Date(e.createdAt).toLocaleDateString("id-ID")}
                      </p>
                    </div>
                    {e.archived && <Badge variant="neutral">arsip</Badge>}
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-xs text-[var(--color-text-muted)]">Belum ada ujian.</p>
            )}
          </section>

          {/* Riwayat aktivitas */}
          {detail.recentEvents.length > 0 && (
            <section>
              <h3 className="mb-2 text-xs font-semibold uppercase tracking-wider text-[var(--color-text-muted)]">
                Riwayat (super admin)
              </h3>
              <ul className="space-y-1.5">
                {detail.recentEvents.map((ev) => (
                  <li key={ev.id} className="flex items-center justify-between gap-2 text-sm">
                    <Badge variant={eventTone(ev.eventType)}>{eventLabel(ev.eventType)}</Badge>
                    <span className="text-[11px] text-[var(--color-text-muted)]">{relativeTime(ev.createdAt)}</span>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </div>
      )}

      <div className="mt-5 flex justify-end border-t border-[var(--color-border)] pt-4">
        <Button variant="secondary" size="sm" onClick={onClose}>
          Tutup
        </Button>
      </div>
    </Modal>
  );
}
