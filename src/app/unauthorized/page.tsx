import type { Metadata } from "next";
import Link from "next/link";
import { getAuthUser } from "@/lib/auth";
import LogoutButton from "@/components/ui/logout-button";
import FloatingThemeToggle from "@/components/ui/floating-theme-toggle";

export const metadata: Metadata = {
  title: "Akses Ditolak — Portal Ujian CBT",
};

export default async function UnauthorizedPage() {
  const user = await getAuthUser();

  return (
    <main className="flex flex-1 flex-col items-center justify-center px-4 text-center">
      <FloatingThemeToggle />
      <div className="w-full max-w-md space-y-6">
        {/* Icon */}
        <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-[var(--color-danger-bg)]">
          <svg
            className="h-8 w-8 text-[var(--color-danger-fg)]"
            fill="none"
            viewBox="0 0 24 24"
            strokeWidth={1.5}
            stroke="currentColor"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              d="M18.364 18.364A9 9 0 0 0 5.636 5.636m12.728 12.728A9 9 0 0 1 5.636 5.636m12.728 12.728L5.636 5.636"
            />
          </svg>
        </div>

        {/* Message */}
        <div>
          <h1 className="text-2xl font-bold">Akses Ditolak</h1>
          <p className="mt-2 text-sm text-[var(--color-text-muted)]">
            Akun Anda tidak memiliki profil yang terdaftar di sistem, atau role
            Anda tidak diizinkan untuk mengakses halaman ini.
          </p>
          {user && (
            <p className="mt-1 text-xs text-[var(--color-text-muted)]">
              Login sebagai: {user.email}
            </p>
          )}
        </div>

        {/* Actions */}
        <div className="flex flex-col items-center gap-3">
          {user ? (
            <LogoutButton />
          ) : (
            <Link
              href="/login"
              className="rounded-lg bg-[var(--color-primary)] px-6 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[var(--color-primary-light)]"
            >
              Login dengan akun lain
            </Link>
          )}
          <Link
            href="/"
            className="text-sm text-[var(--color-text-muted)] transition-colors hover:text-[var(--color-text)]"
          >
            ← Kembali ke beranda
          </Link>
        </div>
      </div>
    </main>
  );
}
