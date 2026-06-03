/* eslint-disable @next/next/no-img-element */
import type { Metadata } from "next";
import StudentLoginForm from "./student-login-form";
import RefreshButton from "./refresh-button";
import FloatingThemeToggle from "@/components/ui/floating-theme-toggle";

export const metadata: Metadata = {
  title: "Masuk Ujian CBT",
  description: "Portal masuk ujian sekolah. Masukkan token untuk memulai.",
};

export default function ExamLoginPage() {
  return (
    <main className="flex min-h-screen items-center justify-center bg-[var(--color-background)] p-4">
      <FloatingThemeToggle />
      <div className="w-full max-w-md overflow-hidden rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface-light)] shadow-2xl">
        <div className="bg-[var(--color-primary)] p-8 text-center text-white flex flex-col items-center">
          <img src="/logo.png" alt="Ujian CBT" className="mb-4 h-24 sm:h-28 w-auto object-contain brightness-0 invert transition-all" />
          <h1 className="text-2xl font-bold tracking-tight">Ujian CBT</h1>
          <p className="mt-2 text-sm text-[var(--color-primary-light)]">
            Pastikan nama dan token Anda sesuai
          </p>
        </div>
        <div className="p-8">
          <StudentLoginForm />
          <RefreshButton />
        </div>
      </div>
    </main>
  );
}
