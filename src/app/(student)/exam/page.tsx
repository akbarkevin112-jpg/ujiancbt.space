/* eslint-disable @next/next/no-img-element */
import type { Metadata } from "next";
import { headers } from "next/headers";
import StudentLoginForm from "./student-login-form";
import RefreshButton from "./refresh-button";
import SebExitButton from "./seb-exit-button";
import FloatingThemeToggle from "@/components/ui/floating-theme-toggle";
import SebDownloadBanner from "@/components/student/SebDownloadBanner";
import { isSebUserAgent } from "@/lib/seb";

export const metadata: Metadata = {
  title: "Masuk Ujian CBT",
  description: "Portal masuk ujian sekolah. Masukkan token untuk memulai.",
};

export default async function ExamLoginPage() {
  // Info unduh SEB hanya untuk yang membuka dari browser biasa — di dalam SEB
  // layar token tetap bersih.
  const inSeb = isSebUserAgent((await headers()).get("user-agent"));

  return (
    <main className="flex min-h-screen flex-col items-center justify-center gap-4 bg-[var(--color-background)] p-4">
      <FloatingThemeToggle />
      <div className="w-full max-w-md overflow-hidden rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface-light)] shadow-2xl">
        <div className="bg-[var(--color-primary)] p-8 text-center text-white flex flex-col items-center">
          <img src="/logo-mark.png" alt="Ujian CBT" className="mb-3 h-20 sm:h-24 w-auto object-contain brightness-0 invert transition-all" />
          <h1 className="text-2xl font-bold tracking-tight">Ujian CBT</h1>
          <p className="mt-2 text-sm text-white/85">
            Masukkan token ujian untuk mulai
          </p>
        </div>
        <div className="p-8">
          <StudentLoginForm />
          <RefreshButton />
          {inSeb && <SebExitButton />}
        </div>
      </div>
      {!inSeb && <SebDownloadBanner />}
    </main>
  );
}
