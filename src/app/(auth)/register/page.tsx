import type { Metadata } from "next";
import Link from "next/link";
import clsx from "clsx";
import RegisterSchoolForm from "./register-form";
import RegisterSoloTeacherForm from "./register-solo-form";
import GoogleAuthButton from "@/components/auth/GoogleAuthButton";
import AuthShell, { AuthDivider } from "@/components/auth/AuthShell";

export const metadata: Metadata = {
  title: "Daftar — Ujian CBT",
  description: "Daftarkan sekolah Anda atau buat akun guru mandiri dan mulai ujian CBT.",
};

const ROLES = [
  { solo: false, href: "/register", title: "Admin sekolah", desc: "Kelola guru, ujian, dan langganan sekolah." },
  { solo: true, href: "/register?tipe=guru", title: "Guru mandiri", desc: "Tanpa akun sekolah, data milik Anda sendiri." },
];

export default async function RegisterPage({
  searchParams,
}: {
  searchParams: Promise<{ tipe?: string }>;
}) {
  const sp = await searchParams;
  const isSolo = sp.tipe === "guru";

  return (
    <AuthShell title="Daftar akun" subtitle="Siapkan ujian pertama dalam beberapa menit." wide>
      <div>
        <p className="mb-2 text-sm font-semibold">Saya mendaftar sebagai</p>
        <div role="radiogroup" aria-label="Jenis akun" className="flex flex-wrap gap-2.5">
          {ROLES.map((r) => {
            const active = r.solo === isSolo;
            return (
              <Link
                key={r.href}
                href={r.href}
                role="radio"
                aria-checked={active}
                replace
                scroll={false}
                className={clsx(
                  "flex min-w-[180px] flex-1 items-start gap-2.5 rounded-[var(--radius-lg)] px-3.5 py-3",
                  active
                    ? "border-2 border-[var(--color-primary)] bg-[var(--color-info-bg)]/60"
                    : "border border-[var(--color-border)] hover:border-[var(--color-border-light)]"
                )}
              >
                <span
                  aria-hidden="true"
                  className={clsx(
                    "mt-0.5 flex h-[18px] w-[18px] shrink-0 items-center justify-center rounded-full border-2",
                    active ? "border-[var(--color-primary)]" : "border-[var(--color-border-light)]"
                  )}
                >
                  {active && <span className="h-2 w-2 rounded-full bg-[var(--color-primary)]" />}
                </span>
                <span>
                  <span className="block font-semibold">{r.title}</span>
                  <span className="block text-[13px] text-[var(--color-text-muted)]">{r.desc}</span>
                </span>
              </Link>
            );
          })}
        </div>
        <p className="mt-2 text-[13px] text-[var(--color-text-muted)]">
          Guru di sekolah yang sudah terdaftar? Minta link undangan dari admin sekolah.
        </p>
      </div>

      {isSolo ? (
        <GoogleAuthButton label="Daftar dengan Google" soloIntent />
      ) : (
        <GoogleAuthButton label="Daftar dengan Google" />
      )}
      <AuthDivider label="atau isi formulir" />
      {isSolo ? <RegisterSoloTeacherForm /> : <RegisterSchoolForm />}

      <p className="text-center text-sm text-[var(--color-text-muted)]">
        Sudah punya akun?{" "}
        <Link href="/login" className="font-semibold text-[var(--color-primary-light)] hover:underline">
          Masuk
        </Link>
      </p>
    </AuthShell>
  );
}
