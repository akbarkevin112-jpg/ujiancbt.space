"use client";

import { useState, useTransition } from "react";
import Button from "@/components/ui/button";
import ConfirmDialog from "@/components/ui/confirm-dialog";
import { useToast } from "@/components/ui/toast";
import { deleteTeacher } from "@/app/actions/teachers";

export default function DeleteTeacherButton({
  teacherId,
  teacherName,
}: {
  teacherId: string;
  teacherName: string;
}) {
  const toast = useToast();
  const [open, setOpen] = useState(false);
  const [pending, startTransition] = useTransition();

  const handleConfirm = () => {
    startTransition(async () => {
      const fd = new FormData();
      fd.set("teacher_id", teacherId);
      const res = await deleteTeacher(fd);
      if (res?.error) {
        toast.error(res.error);
      } else {
        toast.success(`Akun guru "${teacherName}" berhasil dihapus.`);
        setOpen(false);
      }
    });
  };

  return (
    <>
      <Button type="button" size="sm" variant="danger" onClick={() => setOpen(true)}>
        Hapus
      </Button>
      <ConfirmDialog
        open={open}
        title="Hapus akun guru ini?"
        description={`Akun guru "${teacherName}" akan dihapus permanen beserta seluruh aksesnya. Tindakan ini tidak bisa dibatalkan.`}
        confirmLabel="Ya, Hapus"
        tone="danger"
        loading={pending}
        onConfirm={handleConfirm}
        onCancel={() => setOpen(false)}
      />
    </>
  );
}
