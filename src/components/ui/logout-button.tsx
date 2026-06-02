"use client";

import { logoutAction } from "@/app/(auth)/actions";

export default function LogoutButton() {
  return (
    <form action={logoutAction}>
      <button
        type="submit"
        className="rounded-lg border border-[var(--color-border)] px-4 py-2 text-sm text-[var(--color-text-muted)] transition-colors hover:border-[var(--color-danger)]/50 hover:text-[var(--color-danger-fg)]"
      >
        Keluar
      </button>
    </form>
  );
}
