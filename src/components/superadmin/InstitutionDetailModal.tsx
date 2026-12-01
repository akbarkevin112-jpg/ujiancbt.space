"use client";

import { useState, useTransition } from "react";
import Modal from "@/components/ui/modal";
import Badge from "@/components/ui/badge";
import Button from "@/components/ui/button";
import { DropdownMenu, DropdownItem } from "@/components/ui/dropdown-menu";
import ConfirmDialog from "@/components/ui/confirm-dialog";
import { Input, Select } from "@/components/ui/form-field";
import { useToast } from "@/components/ui/toast";
import { eventLabel, eventTone, relativeTime } from "./format";
import {
  setMemberStatus,
  setMemberRole,
  resetMemberPassword,
  deleteMember,
  revokeInvite,
  addBillingRecord,
  deleteBillingRecord,
  sendPendampinganEmail,
  type InstitutionDetail,
  type InstitutionMember,
  type PlatformInstitution,
} from "@/app/actions/platform";

const rupiah = (n: number) => "Rp" + n.toLocaleString("id-ID");

const EMPTY_BILLING = { jumlah: "", plan: "", periodeMulai: "", periodeSelesai: "", metode: "", catatan: "", status: "paid" as "paid" | "pending" };

function statusVariant(s: string): "success" | "warning" | "danger" | "neutral" | "info" {
  if (s === "active" || s === "founding_free") return "success";
  if (s === "trial") return "info";
  if (s === "suspended" || s === "canceled" || s === "rejected") return "danger";
  if (s === "past_due" || s === "pending") return "warning";
  return "neutral";
}

type ConfirmState =
  | { kind: "suspend" | "activate" | "promote" | "demote" | "delete"; member: InstitutionMember }
  | null;

export default function InstitutionDetailModal({
  base,
  detail,
  loading,
  onClose,
  onRefresh,
}: {
  base: PlatformInstitution | null;
  detail: InstitutionDetail | null;
  loading: boolean;
  onClose: () => void;
  onRefresh?: () => void | Promise<void>;
}) {
  const toast = useToast();
  const [pending, startTransition] = useTransition();
  const [busyId, setBusyId] = useState<string | null>(null);
  const [confirm, setConfirm] = useState<ConfirmState>(null);
  const [tempPwd, setTempPwd] = useState<{ name: string; password: string } | null>(null);
  const [showBilling, setShowBilling] = useState(false);
  const [bForm, setBForm] = useState(EMPTY_BILLING);

  const run = (id: string, fn: () => Promise<{ success?: boolean; error?: string }>, okMsg: string) => {
    setBusyId(id);
    startTransition(async () => {
      const res = await fn();
      setBusyId(null);
      setConfirm(null);
      if (res.error) {
        toast.error(res.error);
        return;
      }
      toast.success(okMsg);
      await onRefresh?.();
    });
  };

  const doReset = (m: InstitutionMember) => {
    setBusyId(m.id);
    startTransition(async () => {
      const res = await resetMemberPassword(m.id);
      setBusyId(null);
      if (res.error) {
        toast.error(res.error);
        return;
      }
      if (res.password) setTempPwd({ name: m.name, password: res.password });
    });
  };

  const submitBilling = () => {
    if (!detail) return;
    const jumlah = Number(bForm.jumlah);
    if (!Number.isFinite(jumlah) || jumlah < 0) {
      toast.error("Jumlah tidak valid.");
      return;
    }
    setBusyId("billing-add");
    startTransition(async () => {
      const res = await addBillingRecord({
        institutionId: detail.id,
        jumlah,
        plan: bForm.plan || null,
        periodeMulai: bForm.periodeMulai || null,
        periodeSelesai: bForm.periodeSelesai || null,
        metode: bForm.metode || null,
        catatan: bForm.catatan || null,
        status: bForm.status,
      });
      setBusyId(null);
      if (res.error) {
        toast.error(res.error);
        return;
      }
      toast.success("Pembayaran dicatat.");
      setBForm(EMPTY_BILLING);
      setShowBilling(false);
      await onRefresh?.();
    });
  };

  const kirimPendampingan = () => {
    if (!detail) return;
    setBusyId("pendampingan");
    startTransition(async () => {
      const res = await sendPendampinganEmail(detail.id);
      setBusyId(null);
      if (res.error) {
        toast.error(res.error);
        return;
      }
      toast.success(`Email pendampingan terkirim ke ${(res.sentTo ?? []).join(", ")}.`);
      await onRefresh?.();
    });
  };

  const removeBilling = (id: string) => {
    setBusyId(id);
    startTransition(async () => {
      const res = await deleteBillingRecord(id);
      setBusyId(null);
      if (res.error) {
        toast.error(res.error);
        return;
      }
      toast.success("Catatan dihapus.");
      await onRefresh?.();
    });
  };

  const doConfirm = () => {
    if (!confirm) return;
    const { kind, member } = confirm;
    if (kind === "suspend") run(member.id, () => setMemberStatus(member.id, "suspended"), "Akun dinonaktifkan.");
    else if (kind === "activate") run(member.id, () => setMemberStatus(member.id, "active"), "Akun diaktifkan.");
    else if (kind === "promote") run(member.id, () => setMemberRole(member.id, "admin"), "Dijadikan admin.");
    else if (kind === "demote") run(member.id, () => setMemberRole(member.id, "teacher"), "Diturunkan jadi guru.");
    else if (kind === "delete") run(member.id, () => deleteMember(member.id), "Akun dihapus.");
  };

  const MemberRow = (m: InstitutionMember) => (
    <li key={m.id} className="flex items-center justify-between gap-2 rounded-[var(--radius-md)] bg-[var(--color-surface)] px-3 py-2">
      <div className="min-w-0">
        <p className="truncate text-sm font-medium">{m.name}</p>
        <p className="truncate text-[11px] text-[var(--color-text-muted)]">
          {m.email || "email —"}
          {m.phone ? ` · ${m.phone}` : ""}
        </p>
      </div>
      <div className="flex shrink-0 items-center gap-2">
        {typeof m.examCount === "number" && <span className="text-[11px] text-[var(--color-text-muted)]">{m.examCount} ujian</span>}
        <Badge variant={statusVariant(m.status)}>{m.status}</Badge>
        <DropdownMenu>
          {m.status === "suspended" ? (
            <DropdownItem onClick={() => setConfirm({ kind: "activate", member: m })} disabled={busyId === m.id}>Aktifkan</DropdownItem>
          ) : (
            <DropdownItem tone="danger" onClick={() => setConfirm({ kind: "suspend", member: m })} disabled={busyId === m.id}>Nonaktifkan</DropdownItem>
          )}
          {m.role === "teacher" ? (
            <DropdownItem onClick={() => setConfirm({ kind: "promote", member: m })} disabled={busyId === m.id}>Jadikan admin</DropdownItem>
          ) : (
            <DropdownItem onClick={() => setConfirm({ kind: "demote", member: m })} disabled={busyId === m.id}>Jadikan guru</DropdownItem>
          )}
          <DropdownItem onClick={() => doReset(m)} disabled={busyId === m.id}>Reset sandi</DropdownItem>
          <DropdownItem tone="danger" onClick={() => setConfirm({ kind: "delete", member: m })} disabled={busyId === m.id}>Hapus akun</DropdownItem>
        </DropdownMenu>
      </div>
    </li>
  );

  return (
    <>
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
              {detail.planExpiresAt && (
                <>
                  <span>·</span>
                  <span>Paket s/d {new Date(detail.planExpiresAt).toLocaleDateString("id-ID")}</span>
                </>
              )}
            </div>

            {/* Admin */}
            <section>
              <h3 className="mb-2 text-xs font-semibold uppercase tracking-wider text-[var(--color-text-muted)]">Admin ({detail.admins.length})</h3>
              {detail.admins.length > 0 ? (
                <ul className="space-y-1.5">{detail.admins.map(MemberRow)}</ul>
              ) : (
                <p className="text-xs text-[var(--color-text-muted)]">Belum ada admin.</p>
              )}
            </section>

            {/* Guru */}
            <section>
              <h3 className="mb-2 text-xs font-semibold uppercase tracking-wider text-[var(--color-text-muted)]">Guru ({detail.teachers.length})</h3>
              {detail.teachers.length > 0 ? (
                <ul className="space-y-1.5">{detail.teachers.map(MemberRow)}</ul>
              ) : (
                <p className="text-xs text-[var(--color-text-muted)]">Belum ada guru.</p>
              )}
            </section>

            {/* Undangan guru */}
            {detail.invites.length > 0 && (
              <section>
                <h3 className="mb-2 text-xs font-semibold uppercase tracking-wider text-[var(--color-text-muted)]">Undangan ({detail.invites.length})</h3>
                <ul className="space-y-1.5">
                  {detail.invites.map((iv) => (
                    <li key={iv.id} className="flex items-center justify-between gap-2 rounded-[var(--radius-md)] bg-[var(--color-surface)] px-3 py-2">
                      <div className="min-w-0 text-xs">
                        <span className="font-medium">{iv.reusable ? "Link permanen" : "Sekali pakai"}</span>
                        <span className="text-[var(--color-text-muted)]">
                          {" · "}{iv.redeemedCount} dipakai
                          {iv.expiresAt ? ` · s/d ${new Date(iv.expiresAt).toLocaleDateString("id-ID")}` : ""}
                        </span>
                      </div>
                      <Button type="button" size="sm" variant="ghost" className="text-[var(--color-danger-fg)]" disabled={busyId === iv.id} onClick={() => run(iv.id, () => revokeInvite(iv.id), "Undangan dicabut.")}>
                        Cabut
                      </Button>
                    </li>
                  ))}
                </ul>
              </section>
            )}

            {/* Email pendampingan (kirim manual / tes SMTP) — hanya tenant berbayar aktif */}
            {base && base.status === "active" && base.plan !== "gratis" && !base.founding && (
              <section className="flex items-center justify-between gap-3 rounded-[var(--radius-md)] border border-[var(--color-border)] p-3">
                <div className="min-w-0">
                  <h3 className="text-xs font-semibold uppercase tracking-wider text-[var(--color-text-muted)]">Email pendampingan</h3>
                  <p className="mt-0.5 text-xs text-[var(--color-text-muted)]">
                    Kirim email ajakan pendampingan (WA Kevin) ke admin sekolah ini.
                  </p>
                </div>
                <Button type="button" size="sm" onClick={kirimPendampingan} loading={busyId === "pendampingan"} disabled={pending && busyId !== "pendampingan"}>
                  Kirim email
                </Button>
              </section>
            )}

            {/* Pembayaran (billing manual) */}
            <section>
              <div className="mb-2 flex items-center justify-between gap-2">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-[var(--color-text-muted)]">
                  Pembayaran{detail.billingTotal > 0 ? ` · ${rupiah(detail.billingTotal)} terbayar` : ""}
                </h3>
                <Button type="button" size="sm" variant="ghost" onClick={() => setShowBilling((v) => !v)}>
                  {showBilling ? "Tutup" : "+ Catat"}
                </Button>
              </div>

              {showBilling && (
                <div className="mb-3 space-y-2 rounded-[var(--radius-md)] border border-[var(--color-border)] p-3">
                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                    <label className="text-xs">
                      <span className="mb-1 block text-[var(--color-text-muted)]">Jumlah (Rp)</span>
                      <Input type="number" min="0" value={bForm.jumlah} onChange={(e) => setBForm({ ...bForm, jumlah: e.target.value })} placeholder="0" />
                    </label>
                    <label className="text-xs">
                      <span className="mb-1 block text-[var(--color-text-muted)]">Paket</span>
                      <Input value={bForm.plan} onChange={(e) => setBForm({ ...bForm, plan: e.target.value })} placeholder="pro / basic / institusi" />
                    </label>
                    <label className="text-xs">
                      <span className="mb-1 block text-[var(--color-text-muted)]">Periode mulai</span>
                      <Input type="date" value={bForm.periodeMulai} onChange={(e) => setBForm({ ...bForm, periodeMulai: e.target.value })} />
                    </label>
                    <label className="text-xs">
                      <span className="mb-1 block text-[var(--color-text-muted)]">Periode selesai</span>
                      <Input type="date" value={bForm.periodeSelesai} onChange={(e) => setBForm({ ...bForm, periodeSelesai: e.target.value })} />
                    </label>
                    <label className="text-xs">
                      <span className="mb-1 block text-[var(--color-text-muted)]">Metode</span>
                      <Input value={bForm.metode} onChange={(e) => setBForm({ ...bForm, metode: e.target.value })} placeholder="transfer / tunai / QRIS" />
                    </label>
                    <label className="text-xs">
                      <span className="mb-1 block text-[var(--color-text-muted)]">Status</span>
                      <Select value={bForm.status} onChange={(e) => setBForm({ ...bForm, status: e.target.value as "paid" | "pending" })}>
                        <option value="paid">Lunas</option>
                        <option value="pending">Pending</option>
                      </Select>
                    </label>
                  </div>
                  <label className="block text-xs">
                    <span className="mb-1 block text-[var(--color-text-muted)]">Catatan</span>
                    <Input value={bForm.catatan} onChange={(e) => setBForm({ ...bForm, catatan: e.target.value })} placeholder="opsional" />
                  </label>
                  <div className="flex justify-end">
                    <Button type="button" size="sm" onClick={submitBilling} loading={busyId === "billing-add"}>Simpan</Button>
                  </div>
                </div>
              )}

              {detail.billing.length > 0 ? (
                <ul className="space-y-1.5">
                  {detail.billing.map((b) => (
                    <li key={b.id} className="flex items-center justify-between gap-2 rounded-[var(--radius-md)] bg-[var(--color-surface)] px-3 py-2">
                      <div className="min-w-0">
                        <p className="truncate text-sm font-medium">
                          {rupiah(b.jumlah)}
                          {b.plan ? ` · ${b.plan}` : ""}
                        </p>
                        <p className="truncate text-[11px] text-[var(--color-text-muted)]">
                          {new Date(b.createdAt).toLocaleDateString("id-ID")}
                          {b.metode ? ` · ${b.metode}` : ""}
                          {b.periodeMulai ? ` · ${b.periodeMulai}${b.periodeSelesai ? `–${b.periodeSelesai}` : ""}` : ""}
                          {b.catatan ? ` · ${b.catatan}` : ""}
                        </p>
                      </div>
                      <div className="flex shrink-0 items-center gap-2">
                        <Badge variant={b.status === "paid" ? "success" : "warning"}>{b.status === "paid" ? "lunas" : "pending"}</Badge>
                        <Button type="button" size="sm" variant="ghost" className="text-[var(--color-danger-fg)]" disabled={busyId === b.id} onClick={() => removeBilling(b.id)}>
                          Hapus
                        </Button>
                      </div>
                    </li>
                  ))}
                </ul>
              ) : (
                !showBilling && <p className="text-xs text-[var(--color-text-muted)]">Belum ada catatan pembayaran.</p>
              )}
            </section>

            {/* Ujian terbaru */}
            <section>
              <h3 className="mb-2 text-xs font-semibold uppercase tracking-wider text-[var(--color-text-muted)]">Ujian Terbaru</h3>
              {detail.recentExams.length > 0 ? (
                <ul className="space-y-1.5">
                  {detail.recentExams.map((e) => (
                    <li key={e.id} className="flex items-center justify-between gap-2 rounded-[var(--radius-md)] bg-[var(--color-surface)] px-3 py-2">
                      <div className="min-w-0">
                        <p className="truncate text-sm font-medium">{e.mapel}</p>
                        <p className="text-[11px] text-[var(--color-text-muted)]">{e.kategori ? e.kategori.toUpperCase() : "—"} · {new Date(e.createdAt).toLocaleDateString("id-ID")}</p>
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
                <h3 className="mb-2 text-xs font-semibold uppercase tracking-wider text-[var(--color-text-muted)]">Riwayat (super admin)</h3>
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
          <Button variant="secondary" size="sm" onClick={onClose}>Tutup</Button>
        </div>
      </Modal>

      {/* Konfirmasi aksi anggota */}
      <ConfirmDialog
        open={confirm !== null}
        title={
          confirm?.kind === "delete"
            ? `Hapus akun ${confirm.member.name}?`
            : confirm?.kind === "suspend"
              ? `Nonaktifkan ${confirm?.member.name}?`
              : confirm?.kind === "activate"
                ? `Aktifkan ${confirm?.member.name}?`
                : confirm?.kind === "promote"
                  ? `Jadikan ${confirm?.member.name} admin?`
                  : `Turunkan ${confirm?.member.name} jadi guru?`
        }
        description={
          confirm?.kind === "delete"
            ? "Akun & login dihapus permanen. Data ujian yang sudah dibuat tetap ada."
            : confirm?.kind === "suspend"
              ? "Pengguna tidak bisa login sampai diaktifkan kembali."
              : "Lanjutkan tindakan ini?"
        }
        confirmLabel={confirm?.kind === "delete" ? "Ya, Hapus" : "Ya, Lanjut"}
        tone={confirm?.kind === "delete" || confirm?.kind === "suspend" ? "danger" : "primary"}
        loading={pending && busyId === confirm?.member.id}
        onConfirm={doConfirm}
        onCancel={() => setConfirm(null)}
      />

      {/* Reveal sandi sementara */}
      <Modal
        open={tempPwd !== null}
        onClose={() => setTempPwd(null)}
        size="sm"
        title="Sandi sementara"
        description={tempPwd ? `Untuk ${tempPwd.name}. Salin & sampaikan — hanya tampil sekali.` : undefined}
      >
        <div className="flex items-center gap-2">
          <code className="flex-1 select-all rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-2 font-mono text-sm">
            {tempPwd?.password}
          </code>
          <Button
            type="button"
            size="sm"
            onClick={() => {
              if (tempPwd) {
                void navigator.clipboard?.writeText(tempPwd.password);
                toast.success("Sandi disalin.");
              }
            }}
          >
            Salin
          </Button>
        </div>
        <p className="mt-3 text-xs text-[var(--color-text-muted)]">Minta pengguna login dengan sandi ini lalu segera menggantinya.</p>
      </Modal>
    </>
  );
}
