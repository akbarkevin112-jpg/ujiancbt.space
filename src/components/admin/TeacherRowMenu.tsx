"use client";

import { useState, useTransition } from "react";
import ConfirmDialog from "@/components/ui/confirm-dialog";
import { DropdownItem, DropdownMenu } from "@/components/ui/dropdown-menu";
import { useToast } from "@/components/ui/toast";
import { changeTeacherStatus, deleteTeacher } from "@/app/actions/teachers";
import type { ProfileStatus } from "@/types";

/** Aksi jarang untuk satu guru (suspend/tolak), lalu Hapus paling bawah (merah). Aktifkan & Setujui ada di baris. */
export default function TeacherRowMenu({
  teacherId,
  teacherName,
  status,
}: {
  teacherId: string;
  teacherName: string;
  status: ProfileStatus;
}) {
  const toast = useToast();
  const [confirm, setConfirm] = useState<"suspend" | "delete" | null>(null);
  const [pending, startTransition] = useTransition();

  function run(action: "reject" | "suspend", done: string) {
    startTransition(async () => {
      const res = await changeTeacherStatus(teacherId, action);
      if (res.error) {
        toast.error(res.error);
        return;
      }
      toast.success(done);
      setConfirm(null);
    });
  }

  function remove() {
    startTransition(async () => {
      const fd = new FormData();
      fd.set("teacher_id", teacherId);
      const res = await deleteTeacher(fd);
      if (res?.error) {
        toast.error(res.error);
        return;
      }
      toast.success(`Akun guru "${teacherName}" dihapus.`);
      setConfirm(null);
    });
  }

  return (
    <>
      <DropdownMenu label={`Aksi lain untuk ${teacherName}`}>
        {status === "active" && <DropdownItem onClick={() => setConfirm("suspend")}>Suspend</DropdownItem>}
        {status === "pending" && (
          <DropdownItem onClick={() => run("reject", `Pendaftaran ${teacherName} ditolak.`)}>Tolak</DropdownItem>
        )}
        <DropdownItem tone="danger" onClick={() => setConfirm("delete")}>
          Hapus akun
        </DropdownItem>
      </DropdownMenu>

      <ConfirmDialog
        open={confirm === "suspend"}
        title={`Suspend ${teacherName}?`}
        description="Guru ini tidak bisa membuka dashboard sampai diaktifkan lagi. Ujian dan nilainya tetap tersimpan."
        confirmLabel="Ya, suspend"
        tone="danger"
        loading={pending}
        onConfirm={() => run("suspend", `${teacherName} di-suspend.`)}
        onCancel={() => setConfirm(null)}
      />
      <ConfirmDialog
        open={confirm === "delete"}
        title="Hapus akun guru ini?"
        description={`Akun guru "${teacherName}" akan dihapus permanen beserta seluruh aksesnya. Tindakan ini tidak bisa dibatalkan.`}
        confirmLabel="Ya, hapus"
        tone="danger"
        loading={pending}
        onConfirm={remove}
        onCancel={() => setConfirm(null)}
      />
    </>
  );
}
