"use client";

import { useTransition, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import Button from "@/components/ui/button";
import { useToast } from "@/components/ui/toast";
import { changeTeacherStatus, type TeacherStatusAction } from "@/app/actions/teachers";

/** Tombol ubah status guru di baris (Setujui/Tolak/Aktifkan); galat (mis. kuota penuh) tampil sebagai toast. */
export default function TeacherStatusButton({
  teacherId,
  action,
  children,
  variant = "secondary",
  icon,
}: {
  teacherId: string;
  action: TeacherStatusAction;
  children: ReactNode;
  variant?: "primary" | "secondary" | "success" | "dangerSoft" | "ghost";
  icon?: ReactNode;
}) {
  const toast = useToast();
  const router = useRouter();
  const [pending, startTransition] = useTransition();

  return (
    <Button
      type="button"
      size="sm"
      variant={variant}
      icon={icon}
      loading={pending}
      onClick={() =>
        startTransition(async () => {
          const res = await changeTeacherStatus(teacherId, action);
          if (res.error) {
            toast.error(res.error);
            return;
          }
          router.refresh();
        })
      }
    >
      {children}
    </Button>
  );
}
