"use client";

import { useLinkStatus } from "next/link";
import type { ComponentProps, ReactNode } from "react";
import Button from "@/components/ui/button";

type ButtonProps = ComponentProps<typeof Button>;

/**
 * Tombol CTA yang HARUS diletakkan sebagai anak dari <Link>. Menampilkan spinner
 * (loading) selama navigasi Link belum selesai — feedback "klik kebaca" untuk
 * tujuan yang butuh waktu (mis. /login yang dirender dinamis). Paling andal bila
 * Link-nya prefetch={false} agar pending-state tidak terlewat.
 */
export default function CtaButton({
  children,
  variant,
  size = "sm",
  className,
}: {
  children: ReactNode;
  variant?: ButtonProps["variant"];
  size?: ButtonProps["size"];
  className?: string;
}) {
  const { pending } = useLinkStatus();
  return (
    <Button variant={variant} size={size} loading={pending} className={className}>
      {children}
    </Button>
  );
}
