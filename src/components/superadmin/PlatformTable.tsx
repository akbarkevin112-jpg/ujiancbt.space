"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Table, TableHead, TableBody, TableRow, TableCell } from "@/components/ui/table";
import Badge from "@/components/ui/badge";
import Button from "@/components/ui/button";
import Modal from "@/components/ui/modal";
import { Input, Select } from "@/components/ui/form-field";
import { DropdownMenu, DropdownItem } from "@/components/ui/dropdown-menu";
import ConfirmDialog from "@/components/ui/confirm-dialog";
import { useToast } from "@/components/ui/toast";
import { planBadgeVariant } from "./format";
import InstitutionDetailModal from "./InstitutionDetailModal";
import {
  setInstitutionStatus,
  extendTrial,
  deleteInstitution,
  setInstitutionPlan,
  setInstitutionOverrides,
  getInstitutionDetail,
  type PlatformInstitution,
  type InstitutionDetail,
} from "@/app/actions/platform";
import type { InstitutionPlan } from "@/types";

const PAGE_SIZE = 20;

const PLAN_OPTIONS: { key: InstitutionPlan; label: string; desc: string }[] = [
  { key: "gratis", label: "Gratis", desc: "20 peserta · fitur dasar" },
  { key: "guru", label: "Guru", desc: "50 peserta · paket guru mandiri" },
  { key: "basic", label: "Basic", desc: "150 peserta · import + acak" },
  { key: "pro", label: "Pro", desc: "500 peserta · semua fitur" },
  { key: "institusi", label: "Institusi", desc: "1.000 peserta · unlimited" },
];

function statusVariant(s: string): "success" | "warning" | "danger" | "neutral" | "info" {
  if (s === "active" || s === "founding_free") return "success";
  if (s === "trial") return "info";
  if (s === "suspended" || s === "canceled") return "danger";
  if (s === "past_due") return "warning";
  return "neutral";
}

type SortKey = "newest" | "name" | "teachers" | "sessions" | "trial";

export default function PlatformTable({ institutions }: { institutions: PlatformInstitution[] }) {
  const toast = useToast();
  const router = useRouter();
  const [busy, setBusy] = useState<string | null>(null);
  const [confirm, setConfirm] = useState<{ inst: PlatformInstitution; action: "suspend" | "activate" } | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<PlatformInstitution | null>(null);
  const [confirmText, setConfirmText] = useState("");
  const [planTarget, setPlanTarget] = useState<PlatformInstitution | null>(null);

  // Override lanjutan
  const [ovTarget, setOvTarget] = useState<PlatformInstitution | null>(null);
  const [ovQuota, setOvQuota] = useState("");
  const [ovFounding, setOvFounding] = useState(false);
  const [ovTrial, setOvTrial] = useState("");

  // Detail drill-down
  const [detailFor, setDetailFor] = useState<PlatformInstitution | null>(null);
  const [detail, setDetail] = useState<InstitutionDetail | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);

  // Toolbar
  const [q, setQ] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [planFilter, setPlanFilter] = useState<string>("all");
  const [sort, setSort] = useState<SortKey>("newest");
  const [page, setPage] = useState(1);

  const filtered = useMemo(() => {
    const needle = q.trim().toLowerCase();
    let list = institutions.filter((i) => {
      if (needle && !i.nama.toLowerCase().includes(needle) && !(i.slug ?? "").toLowerCase().includes(needle)) return false;
      if (statusFilter !== "all" && i.status !== statusFilter) return false;
      if (planFilter !== "all" && i.effectivePlanKey !== planFilter) return false;
      return true;
    });
    list = [...list].sort((a, b) => {
      switch (sort) {
        case "name":
          return a.nama.localeCompare(b.nama);
        case "teachers":
          return b.teacherCount - a.teacherCount;
        case "sessions":
          return b.studentSessionCount - a.studentSessionCount;
        case "trial": {
          const at = a.status === "trial" ? a.trialDaysLeft : Number.POSITIVE_INFINITY;
          const bt = b.status === "trial" ? b.trialDaysLeft : Number.POSITIVE_INFINITY;
          return at - bt;
        }
        default:
          return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
      }
    });
    return list;
  }, [institutions, q, statusFilter, planFilter, sort]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const currentPage = Math.min(page, totalPages);
  const pageItems = filtered.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE);

  function resetPage() {
    setPage(1);
  }

  async function doDelete() {
    if (!deleteTarget || confirmText.trim() !== deleteTarget.nama) return;
    setBusy(deleteTarget.id);
    const res = await deleteInstitution(deleteTarget.id);
    setBusy(null);
    if (res.error) toast.error(res.error);
    else {
      toast.success(`Sekolah "${deleteTarget.nama}" beserta seluruh datanya dihapus.`);
      setDeleteTarget(null);
      setConfirmText("");
      router.refresh();
    }
  }

  async function doStatus(id: string, status: "suspended" | "active") {
    setBusy(id);
    const res = await setInstitutionStatus(id, status);
    setBusy(null);
    setConfirm(null);
    if (res.error) toast.error(res.error);
    else {
      toast.success(status === "suspended" ? "Sekolah di-suspend." : "Sekolah diaktifkan.");
      router.refresh();
    }
  }

  async function doExtend(id: string, days: number) {
    setBusy(id);
    const res = await extendTrial(id, days);
    setBusy(null);
    if (res.error) toast.error(res.error);
    else {
      toast.success(`Trial diperpanjang ${days} hari.`);
      router.refresh();
    }
  }

  async function doSetPlan(plan: InstitutionPlan) {
    if (!planTarget) return;
    setBusy(planTarget.id);
    const res = await setInstitutionPlan(planTarget.id, plan);
    setBusy(null);
    if (res.error) toast.error(res.error);
    else {
      toast.success(`Paket "${planTarget.nama}" diubah ke ${plan}.`);
      setPlanTarget(null);
      router.refresh();
    }
  }

  function openOverride(i: PlatformInstitution) {
    setOvTarget(i);
    setOvQuota(i.maxStudentsOverride != null ? String(i.maxStudentsOverride) : "");
    setOvFounding(i.founding);
    setOvTrial(i.trialEndsAt ? i.trialEndsAt.slice(0, 10) : "");
  }

  async function doSaveOverride() {
    if (!ovTarget) return;
    setBusy(ovTarget.id);
    const res = await setInstitutionOverrides(ovTarget.id, {
      quotaOverride: ovQuota.trim() === "" ? null : Number(ovQuota),
      founding: ovFounding,
      trialEndsAt: ovTrial ? new Date(`${ovTrial}T23:59:59`).toISOString() : null,
    });
    setBusy(null);
    if (res.error) toast.error(res.error);
    else {
      toast.success(`Override "${ovTarget.nama}" tersimpan.`);
      setOvTarget(null);
      router.refresh();
    }
  }

  async function openDetail(inst: PlatformInstitution) {
    setDetailFor(inst);
    setDetail(null);
    setDetailLoading(true);
    const res = await getInstitutionDetail(inst.id);
    setDetailLoading(false);
    if (res.error) {
      toast.error(res.error);
      setDetailFor(null);
      return;
    }
    setDetail(res.data ?? null);
  }

  if (institutions.length === 0) {
    return <div className="py-12 text-center text-[var(--color-text-muted)]">Belum ada sekolah terdaftar.</div>;
  }

  return (
    <>
      {/* Toolbar */}
      <div className="mb-3 flex flex-col gap-2 sm:flex-row sm:items-center">
        <div className="sm:max-w-xs sm:flex-1">
          <Input
            value={q}
            onChange={(e) => {
              setQ(e.target.value);
              resetPage();
            }}
            placeholder="Cari nama / slug sekolah…"
            autoComplete="off"
          />
        </div>
        <div className="flex flex-wrap gap-2">
          <Select
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value);
              resetPage();
            }}
            className="!py-2 !text-xs"
          >
            <option value="all">Semua status</option>
            <option value="trial">Trial</option>
            <option value="active">Aktif</option>
            <option value="founding_free">Founding</option>
            <option value="suspended">Suspended</option>
            <option value="past_due">Past due</option>
            <option value="canceled">Canceled</option>
          </Select>
          <Select
            value={planFilter}
            onChange={(e) => {
              setPlanFilter(e.target.value);
              resetPage();
            }}
            className="!py-2 !text-xs"
          >
            <option value="all">Semua paket</option>
            <option value="gratis">Gratis</option>
            <option value="guru">Guru</option>
            <option value="basic">Basic</option>
            <option value="pro">Pro</option>
            <option value="institusi">Institusi</option>
          </Select>
          <Select value={sort} onChange={(e) => setSort(e.target.value as SortKey)} className="!py-2 !text-xs">
            <option value="newest">Terbaru</option>
            <option value="name">Nama A–Z</option>
            <option value="teachers">Guru terbanyak</option>
            <option value="sessions">Sesi terbanyak</option>
            <option value="trial">Trial paling dekat</option>
          </Select>
        </div>
      </div>

      <p className="mb-2 text-xs text-[var(--color-text-muted)]">
        {filtered.length.toLocaleString("id-ID")} sekolah
        {filtered.length !== institutions.length && ` (dari ${institutions.length.toLocaleString("id-ID")})`}
      </p>

      <Table>
        <TableHead>
          <TableCell header>Sekolah</TableCell>
          <TableCell header>Paket</TableCell>
          <TableCell header>Status</TableCell>
          <TableCell header className="text-center">Guru</TableCell>
          <TableCell header className="text-center">Ujian</TableCell>
          <TableCell header className="text-center">Aktif</TableCell>
          <TableCell header className="text-center">Sesi</TableCell>
          <TableCell header className="text-right">Aksi</TableCell>
        </TableHead>
        <TableBody>
          {pageItems.map((i) => {
            const nearQuota = i.maxConcurrentStudents > 0 && i.activeNow >= Math.ceil(i.maxConcurrentStudents * 0.8);
            return (
              <TableRow key={i.id}>
                <TableCell>
                  <button
                    type="button"
                    onClick={() => openDetail(i)}
                    className="text-left font-medium text-[var(--color-text)] hover:text-[var(--color-accent-fg)] hover:underline"
                  >
                    {i.nama}
                  </button>
                  <div className="text-xs text-[var(--color-text-muted)]">
                    {i.institutionType === "individual" && <span className="mr-1 font-semibold text-[var(--color-accent-fg)]">GURU MANDIRI</span>}
                    {i.founding && <span className="mr-1 font-semibold text-[var(--color-accent-fg)]">FOUNDING</span>}
                    {new Date(i.createdAt).toLocaleDateString("id-ID")}
                  </div>
                </TableCell>
                <TableCell>
                  <Badge variant={planBadgeVariant(i.effectivePlanKey)}>{i.effectivePlanLabel}</Badge>
                  <div className="mt-0.5 text-xs text-[var(--color-text-muted)]">maks {i.maxConcurrentStudents.toLocaleString("id-ID")}</div>
                </TableCell>
                <TableCell><Badge variant={statusVariant(i.status)}>{i.status}</Badge></TableCell>
                <TableCell className="text-center">
                  {i.teacherCount}
                  {i.pendingTeacherCount > 0 && (
                    <span className="ml-1 text-[10px] font-semibold text-[var(--color-warning-fg)]">+{i.pendingTeacherCount}</span>
                  )}
                </TableCell>
                <TableCell className="text-center">{i.examCount}</TableCell>
                <TableCell className="text-center">
                  <span className={nearQuota ? "font-bold text-[var(--color-danger-fg)]" : undefined}>{i.activeNow}</span>
                </TableCell>
                <TableCell className="text-center">{i.studentSessionCount.toLocaleString("id-ID")}</TableCell>
                <TableCell className="text-right">
                  <DropdownMenu>
                    <DropdownItem onClick={() => openDetail(i)} disabled={busy === i.id}>Lihat detail</DropdownItem>
                    <DropdownItem onClick={() => setPlanTarget(i)} disabled={busy === i.id}>Ubah paket…</DropdownItem>
                    <DropdownItem onClick={() => openOverride(i)} disabled={busy === i.id}>Override lanjutan…</DropdownItem>
                    <DropdownItem onClick={() => doExtend(i.id, 3)} disabled={busy === i.id}>Perpanjang trial +3 hari</DropdownItem>
                    <DropdownItem onClick={() => doExtend(i.id, 30)} disabled={busy === i.id}>Perpanjang +30 hari</DropdownItem>
                    {!i.founding && (
                      i.status === "suspended" ? (
                        <DropdownItem onClick={() => setConfirm({ inst: i, action: "activate" })} disabled={busy === i.id}>Aktifkan kembali</DropdownItem>
                      ) : (
                        <DropdownItem tone="danger" onClick={() => setConfirm({ inst: i, action: "suspend" })} disabled={busy === i.id}>Suspend sekolah</DropdownItem>
                      )
                    )}
                    {!i.founding && (
                      <DropdownItem
                        tone="danger"
                        onClick={() => {
                          setDeleteTarget(i);
                          setConfirmText("");
                        }}
                        disabled={busy === i.id}
                      >
                        Hapus sekolah permanen
                      </DropdownItem>
                    )}
                  </DropdownMenu>
                </TableCell>
              </TableRow>
            );
          })}
        </TableBody>
      </Table>

      {filtered.length === 0 && (
        <div className="py-10 text-center text-sm text-[var(--color-text-muted)]">Tidak ada sekolah yang cocok dengan filter.</div>
      )}

      {/* Paginasi */}
      {totalPages > 1 && (
        <div className="mt-4 flex items-center justify-between">
          <Button variant="secondary" size="sm" disabled={currentPage <= 1} onClick={() => setPage(currentPage - 1)}>
            ← Sebelumnya
          </Button>
          <span className="text-xs text-[var(--color-text-muted)]">
            Halaman {currentPage} / {totalPages}
          </span>
          <Button variant="secondary" size="sm" disabled={currentPage >= totalPages} onClick={() => setPage(currentPage + 1)}>
            Berikutnya →
          </Button>
        </div>
      )}

      {/* Detail drawer/modal */}
      <InstitutionDetailModal
        base={detailFor}
        detail={detail}
        loading={detailLoading}
        onClose={() => {
          setDetailFor(null);
          setDetail(null);
        }}
        onRefresh={async () => {
          if (!detailFor) return;
          const res = await getInstitutionDetail(detailFor.id);
          if (res.data) setDetail(res.data);
        }}
      />

      {/* Ubah paket */}
      <Modal
        open={planTarget !== null}
        onClose={busy ? () => {} : () => setPlanTarget(null)}
        dismissible={!busy}
        size="md"
        title="Ubah paket sekolah"
        description={planTarget ? `${planTarget.nama} — saat ini ${planTarget.effectivePlanLabel}` : undefined}
      >
        <div className="grid gap-2 sm:grid-cols-2">
          {PLAN_OPTIONS.map((p) => {
            const isCurrent = planTarget?.effectivePlanKey === p.key;
            return (
              <button
                key={p.key}
                type="button"
                disabled={!!busy || isCurrent}
                onClick={() => doSetPlan(p.key)}
                className="rounded-[var(--radius-lg)] border border-[var(--color-border)] p-3 text-left transition-colors hover:border-[var(--color-accent-light)] hover:bg-[var(--color-surface-hover)] disabled:cursor-not-allowed disabled:opacity-50"
              >
                <div className="flex items-center justify-between">
                  <span className="font-semibold">{p.label}</span>
                  {isCurrent && <Badge variant="neutral">sekarang</Badge>}
                </div>
                <p className="mt-0.5 text-xs text-[var(--color-text-muted)]">{p.desc}</p>
              </button>
            );
          })}
        </div>
        <p className="mt-3 text-xs text-[var(--color-text-muted)]">
          Mengubah paket menyetel status sekolah menjadi <strong>aktif</strong> dan menghapus masa trial.
        </p>
      </Modal>

      {/* Override lanjutan */}
      <Modal
        open={ovTarget !== null}
        onClose={busy ? () => {} : () => setOvTarget(null)}
        dismissible={!busy}
        size="md"
        title="Override lanjutan"
        description={ovTarget ? ovTarget.nama : undefined}
      >
        <div className="space-y-4">
          <div>
            <label className="mb-1 block text-sm font-semibold">Kuota peserta custom</label>
            <Input
              type="number"
              value={ovQuota}
              onChange={(e) => setOvQuota(e.target.value)}
              placeholder={ovTarget ? `kosong = ikut paket (${ovTarget.maxConcurrentStudents})` : ""}
            />
            <p className="mt-1 text-xs text-[var(--color-text-muted)]">Kosongkan untuk mengikuti kuota preset paket.</p>
          </div>
          <div>
            <label className="mb-1 block text-sm font-semibold">Akhir masa trial</label>
            <Input type="date" value={ovTrial} onChange={(e) => setOvTrial(e.target.value)} />
            <p className="mt-1 text-xs text-[var(--color-text-muted)]">Mengisi tanggal menyetel status jadi trial. Kosong = tanpa trial.</p>
          </div>
          <label className="flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              checked={ovFounding}
              onChange={(e) => setOvFounding(e.target.checked)}
              className="h-4 w-4 accent-[var(--color-primary)]"
            />
            Founding (kuota unlimited, gratis selamanya)
          </label>
        </div>
        <div className="mt-5 flex justify-end gap-2 border-t border-[var(--color-border)] pt-4">
          <Button variant="secondary" size="sm" onClick={() => setOvTarget(null)} disabled={!!busy}>Batal</Button>
          <Button size="sm" onClick={doSaveOverride} loading={busy === ovTarget?.id}>Simpan</Button>
        </div>
      </Modal>

      <ConfirmDialog
        open={confirm !== null}
        title={confirm?.action === "suspend" ? "Suspend sekolah ini?" : "Aktifkan sekolah ini?"}
        description={
          confirm?.action === "suspend"
            ? `"${confirm?.inst.nama}" tidak akan bisa membuat ujian/fitur baru. Ujian berjalan & data tetap aman.`
            : `"${confirm?.inst.nama}" akan kembali aktif.`
        }
        confirmLabel={confirm?.action === "suspend" ? "Ya, Suspend" : "Ya, Aktifkan"}
        tone={confirm?.action === "suspend" ? "danger" : "primary"}
        loading={busy === confirm?.inst.id}
        onConfirm={() => confirm && doStatus(confirm.inst.id, confirm.action === "suspend" ? "suspended" : "active")}
        onCancel={() => setConfirm(null)}
      />

      <Modal
        open={deleteTarget !== null}
        onClose={busy ? () => {} : () => setDeleteTarget(null)}
        dismissible={!busy}
        size="md"
        title="Hapus sekolah permanen?"
        description="Tindakan ini TIDAK BISA dibatalkan."
        footer={
          <>
            <Button variant="secondary" size="sm" onClick={() => setDeleteTarget(null)} disabled={!!busy}>
              Batal
            </Button>
            <Button
              variant="danger"
              size="sm"
              onClick={doDelete}
              loading={busy === deleteTarget?.id}
              disabled={confirmText.trim() !== deleteTarget?.nama}
            >
              Hapus Permanen
            </Button>
          </>
        }
      >
        <div className="space-y-3">
          <div className="rounded-lg border border-[var(--color-danger)]/30 bg-[var(--color-danger-bg)] p-3 text-sm text-[var(--color-danger-fg)]">
            Menghapus <strong>{deleteTarget?.nama}</strong> akan menghapus PERMANEN:
            seluruh <strong>{deleteTarget?.examCount} ujian</strong> (beserta soal, sesi & jawaban siswa),
            <strong> {deleteTarget?.teacherCount} akun guru</strong> + admin, roster, dan undangan sekolah ini.
          </div>
          <div>
            <label className="mb-1 block text-sm text-[var(--color-text-muted)]">
              Ketik nama sekolah <strong className="text-[var(--color-text)]">{deleteTarget?.nama}</strong> untuk konfirmasi:
            </label>
            <Input
              value={confirmText}
              onChange={(e) => setConfirmText(e.target.value)}
              placeholder={deleteTarget?.nama}
              autoComplete="off"
            />
          </div>
        </div>
      </Modal>
    </>
  );
}
