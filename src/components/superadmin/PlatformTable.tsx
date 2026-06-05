"use client";

import { useState } from "react";
import { Table, TableHead, TableBody, TableRow, TableCell } from "@/components/ui/table";
import Badge from "@/components/ui/badge";
import Button from "@/components/ui/button";
import Modal from "@/components/ui/modal";
import { Input } from "@/components/ui/form-field";
import { DropdownMenu, DropdownItem } from "@/components/ui/dropdown-menu";
import ConfirmDialog from "@/components/ui/confirm-dialog";
import { useToast } from "@/components/ui/toast";
import { setInstitutionStatus, extendTrial, deleteInstitution, type PlatformInstitution } from "@/app/actions/platform";

function statusVariant(s: string): "success" | "warning" | "danger" | "neutral" | "info" {
  if (s === "active" || s === "founding_free") return "success";
  if (s === "trial") return "info";
  if (s === "suspended" || s === "canceled") return "danger";
  if (s === "past_due") return "warning";
  return "neutral";
}

export default function PlatformTable({ institutions }: { institutions: PlatformInstitution[] }) {
  const toast = useToast();
  const [busy, setBusy] = useState<string | null>(null);
  const [confirm, setConfirm] = useState<{ inst: PlatformInstitution; action: "suspend" | "activate" } | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<PlatformInstitution | null>(null);
  const [confirmText, setConfirmText] = useState("");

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
    }
  }

  async function doStatus(id: string, status: "suspended" | "active") {
    setBusy(id);
    const res = await setInstitutionStatus(id, status);
    setBusy(null);
    setConfirm(null);
    if (res.error) toast.error(res.error);
    else toast.success(status === "suspended" ? "Sekolah di-suspend." : "Sekolah diaktifkan.");
  }

  async function doExtend(id: string, days: number) {
    setBusy(id);
    const res = await extendTrial(id, days);
    setBusy(null);
    if (res.error) toast.error(res.error);
    else toast.success(`Trial diperpanjang ${days} hari.`);
  }

  if (institutions.length === 0) {
    return <div className="py-12 text-center text-[var(--color-text-muted)]">Belum ada sekolah terdaftar.</div>;
  }

  return (
    <>
      <Table>
        <TableHead>
          <TableCell header>Sekolah</TableCell>
          <TableCell header>Paket</TableCell>
          <TableCell header>Status</TableCell>
          <TableCell header className="text-center">Guru</TableCell>
          <TableCell header className="text-center">Ujian</TableCell>
          <TableCell header className="text-center">Sesi</TableCell>
          <TableCell header className="text-right">Aksi</TableCell>
        </TableHead>
        <TableBody>
          {institutions.map((i) => (
            <TableRow key={i.id}>
              <TableCell>
                <div className="font-medium">{i.nama}</div>
                <div className="text-xs text-[var(--color-text-muted)]">
                  {i.founding && <span className="mr-1 font-semibold text-[var(--color-accent-fg)]">FOUNDING</span>}
                  {new Date(i.createdAt).toLocaleDateString("id-ID")}
                </div>
              </TableCell>
              <TableCell>
                <div className="text-sm font-semibold">{i.effectivePlanLabel}</div>
                <div className="text-xs text-[var(--color-text-muted)]">maks {i.maxConcurrentStudents.toLocaleString("id-ID")} peserta</div>
              </TableCell>
              <TableCell><Badge variant={statusVariant(i.status)}>{i.status}</Badge></TableCell>
              <TableCell className="text-center">{i.teacherCount}</TableCell>
              <TableCell className="text-center">{i.examCount}</TableCell>
              <TableCell className="text-center">{i.studentSessionCount}</TableCell>
              <TableCell className="text-right">
                {i.founding ? (
                  <span className="text-xs text-[var(--color-text-muted)]">dilindungi</span>
                ) : (
                  <DropdownMenu>
                    <DropdownItem onClick={() => doExtend(i.id, 3)} disabled={busy === i.id}>Perpanjang trial +3 hari</DropdownItem>
                    <DropdownItem onClick={() => doExtend(i.id, 30)} disabled={busy === i.id}>Perpanjang +30 hari</DropdownItem>
                    {i.status === "suspended" ? (
                      <DropdownItem onClick={() => setConfirm({ inst: i, action: "activate" })} disabled={busy === i.id}>Aktifkan kembali</DropdownItem>
                    ) : (
                      <DropdownItem tone="danger" onClick={() => setConfirm({ inst: i, action: "suspend" })} disabled={busy === i.id}>Suspend sekolah</DropdownItem>
                    )}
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
                  </DropdownMenu>
                )}
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>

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
