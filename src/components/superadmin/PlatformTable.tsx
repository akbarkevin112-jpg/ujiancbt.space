"use client";

import { useState } from "react";
import { Table, TableHead, TableBody, TableRow, TableCell } from "@/components/ui/table";
import Badge from "@/components/ui/badge";
import { DropdownMenu, DropdownItem } from "@/components/ui/dropdown-menu";
import ConfirmDialog from "@/components/ui/confirm-dialog";
import { useToast } from "@/components/ui/toast";
import { setInstitutionStatus, extendTrial, type PlatformInstitution } from "@/app/actions/platform";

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
    </>
  );
}
