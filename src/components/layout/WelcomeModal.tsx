"use client";

import { useEffect, useState, useTransition } from "react";
import Link from "next/link";
import Button from "@/components/ui/button";
import { getWelcomeState, dismissWelcome, type WelcomeState } from "@/app/actions/welcome";

const ADMIN_LINKS = [
  { href: "/admin/teachers", label: "Kelola Guru" },
  { href: "/admin/exams", label: "Buat Ujian" },
  { href: "/admin/roster", label: "Isi Roster" },
  { href: "/admin/langganan", label: "Langganan" },
  { href: "/panduan", label: "Video Panduan" },
];
const TEACHER_LINKS = [
  { href: "/teacher/exams", label: "Buat Ujian" },
  { href: "/teacher/bank-soal", label: "Bank Soal" },
  { href: "/teacher/roster", label: "Isi Roster" },
  { href: "/panduan", label: "Video Panduan" },
];

export default function WelcomeModal() {
  const [state, setState] = useState<WelcomeState | null>(null);
  const [pending, startTransition] = useTransition();

  useEffect(() => {
    let active = true;
    getWelcomeState().then((s) => {
      if (active && s.show) setState(s);
    });
    return () => {
      active = false;
    };
  }, []);

  if (!state) return null;
  const isAdmin = state.role === "admin";
  const links = isAdmin ? ADMIN_LINKS : TEACHER_LINKS;

  const close = () =>
    startTransition(async () => {
      await dismissWelcome();
      setState(null);
    });

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center overflow-y-auto bg-black/50 p-4">
      <div className="my-4 w-full max-w-lg overflow-hidden rounded-[var(--radius-lg)] border border-[var(--color-border)] bg-[var(--color-surface)] shadow-token-lg">
        {/* Header gradient */}
        <div className="bg-gradient-brand px-6 py-5 text-white">
          <p className="text-xs font-semibold uppercase tracking-widest opacity-90">Selamat datang 🎉</p>
          <h2 className="mt-1 text-xl font-bold">Halo, {state.name || "Pengguna"}!</h2>
          <p className="mt-1 text-sm opacity-90">
            {state.schoolName ? `${state.schoolName} · ` : ""}
            {isAdmin ? "Akun Admin" : "Akun Guru"}
          </p>
        </div>

        <div className="space-y-4 px-6 py-5">
          <p className="text-sm leading-relaxed text-[var(--color-text-muted)]">
            Terima kasih sudah bergabung di <b className="text-[var(--color-text)]">Portal Ujian CBT</b>.
            {isAdmin
              ? " Sebagai admin, kamu bisa mengelola guru, ujian, roster siswa, serta paket langganan sekolah."
              : " Sebagai guru, kamu bisa membuat ujian CBT, menyusun bank soal, dan mengelola roster siswa."}
          </p>

          {/* Kartu paket */}
          <div className="rounded-[var(--radius-lg)] border border-[var(--color-border)] bg-[var(--color-surface-light)] px-4 py-3">
            <div className="flex items-center justify-between gap-3">
              <span className="text-xs font-semibold uppercase tracking-wider text-[var(--color-text-muted)]">Paket Sekolah</span>
              <span className="rounded-full bg-[var(--color-primary)]/15 px-2.5 py-0.5 text-xs font-bold text-[var(--color-primary-light)]">
                {state.planLabel}
              </span>
            </div>
            <p className="mt-1.5 text-sm text-[var(--color-text)]">
              Kapasitas hingga <b>{state.maxStudents ?? "—"}</b> siswa bersamaan saat ujian.
              {state.isTrial && state.trialDaysLeft != null && state.trialDaysLeft > 0 && (
                <> Masa coba <b>{state.trialDaysLeft} hari</b> lagi.</>
              )}
            </p>
          </div>

          {/* Langkah awal */}
          <div>
            <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-[var(--color-text-muted)]">Mulai dari sini</p>
            <div className="flex flex-wrap gap-2">
              {links.map((l) => (
                <Link
                  key={l.href}
                  href={l.href}
                  onClick={() => void dismissWelcome()}
                  className="rounded-lg border border-[var(--color-border)] px-3 py-1.5 text-sm font-semibold text-[var(--color-primary-light)] transition-colors hover:bg-[var(--color-surface-light)]"
                >
                  {l.label}
                </Link>
              ))}
            </div>
          </div>

          {isAdmin && (
            <div className="rounded-[var(--radius-lg)] border border-[var(--color-info)]/30 bg-[var(--color-info-bg)]/50 px-4 py-3 text-sm">
              <p className="text-[var(--color-text)]">
                Butuh bantuan atau ada pertanyaan? Kamu bisa <b>menghubungi Super Admin</b> langsung lewat menu Pesan.
              </p>
              <Link
                href="/admin?chat=1&su=1"
                onClick={() => void dismissWelcome()}
                className="mt-2 inline-block text-sm font-semibold text-[var(--color-primary-light)] hover:underline"
              >
                Hubungi Super Admin →
              </Link>
            </div>
          )}
        </div>

        <div className="flex justify-end border-t border-[var(--color-border)] px-6 py-3">
          <Button type="button" onClick={close} loading={pending}>
            Mulai Sekarang
          </Button>
        </div>
      </div>
    </div>
  );
}
