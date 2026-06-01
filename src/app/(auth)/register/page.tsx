/* eslint-disable @next/next/no-img-element */
import type { Metadata } from "next";
import Link from "next/link";
import FloatingThemeToggle from "@/components/ui/floating-theme-toggle";
import RegisterTeacherForm from "./register-form";

export const metadata: Metadata = {
  title: "Registrasi Guru - Portal Ujian CBT",
  description: "Halaman pendaftaran akun guru Portal Ujian CBT.",
};

const approvalSteps = [
  {
    title: "Daftar",
    description: "Isi identitas guru dan data sekolah.",
  },
  {
    title: "Review Admin",
    description: "Admin memeriksa data sebelum akun aktif.",
  },
  {
    title: "Akses Guru",
    description: "Akun yang disetujui bisa masuk dashboard guru.",
  },
];

export default function RegisterTeacherPage() {
  return (
    <main className="min-h-screen px-4 py-8 sm:py-10">
      <FloatingThemeToggle />
      <div className="mx-auto grid w-full max-w-6xl gap-6 lg:grid-cols-[0.9fr_1.1fr]">
        <section className="flex flex-col justify-between rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] p-6 lg:p-8">
          <div>
            <Link
              href="/login"
              className="inline-flex text-sm font-semibold text-[var(--color-primary-light)] transition-colors hover:text-[var(--color-text)]"
            >
              Kembali ke login
            </Link>

            <div className="mt-8">
              <img src="/logo.png" alt="Sekolah Rakyat" className="h-20 w-auto object-contain" />
              <p className="mt-6 text-sm font-semibold uppercase text-[var(--color-primary-light)]">
                Registrasi Guru
              </p>
              <h1 className="mt-3 text-3xl font-bold tracking-tight text-[var(--color-text)] sm:text-4xl">
                Ajukan akses dashboard CBT
              </h1>
              <p className="mt-4 max-w-xl text-sm leading-6 text-[var(--color-text-muted)]">
                Akun guru baru akan masuk daftar peninjauan admin. Setelah
                disetujui, guru dapat membuat ujian, mengelola soal, memantau
                sesi, dan melihat hasil sesuai kewenangan.
              </p>
            </div>
          </div>

          <div className="mt-10 space-y-3">
            {approvalSteps.map((step, index) => (
              <div
                key={step.title}
                className="flex gap-3 rounded-lg border border-[var(--color-border)] bg-[var(--color-surface-light)] p-4"
              >
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[var(--color-primary)] text-sm font-bold text-white">
                  {index + 1}
                </span>
                <span>
                  <span className="block text-sm font-semibold text-[var(--color-text)]">
                    {step.title}
                  </span>
                  <span className="mt-1 block text-sm leading-5 text-[var(--color-text-muted)]">
                    {step.description}
                  </span>
                </span>
              </div>
            ))}
          </div>
        </section>

        <section className="rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] p-6 shadow-2xl shadow-black/10 lg:p-8">
          <div className="mb-6 flex flex-col gap-2 border-b border-[var(--color-border)] pb-5">
            <h2 className="text-xl font-bold text-[var(--color-text)]">
              Data Pengajuan
            </h2>
            <p className="text-sm leading-6 text-[var(--color-text-muted)]">
              Gunakan email aktif. Role akun akan otomatis diset sebagai guru
              dan status awalnya menunggu approval admin.
            </p>
          </div>

          <RegisterTeacherForm />
        </section>
      </div>
    </main>
  );
}
