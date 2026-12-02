"use client";

import { useActionState, useEffect } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { joinTeacherAction } from "@/app/(auth)/onboarding-actions";
import type { AuthActionResult } from "@/app/(auth)/actions";
import { FormField, Input } from "@/components/ui/form-field";
import { PasswordInput } from "@/components/ui/password-input";
import Button from "@/components/ui/button";
import { Alert } from "@/components/ui/error-state";

export default function JoinForm({ token }: { token: string }) {
  const [state, formAction, isPending] = useActionState<AuthActionResult, FormData>(joinTeacherAction, {});
  const router = useRouter();

  useEffect(() => {
    if (state.redirectUrl) router.push(state.redirectUrl);
  }, [state.redirectUrl, router]);

  if (state.success) {
    return (
      <div className="rounded-lg border border-[var(--color-success)]/30 bg-[var(--color-success-bg)] p-5 text-center">
        <p className="text-sm font-bold text-[var(--color-success-fg)]">Berhasil bergabung! 🎉</p>
        <p className="mt-2 text-sm leading-relaxed text-[var(--color-text-muted)]">{state.success}</p>
        <Link href="/login" className="mt-5 inline-block"><Button>Ke Halaman Login</Button></Link>
      </div>
    );
  }

  return (
    <form action={formAction} className="space-y-4">
      <input type="hidden" name="token" value={token} />
      {state.error && <Alert variant="error">{state.error}</Alert>}

      <FormField label="Nama Lengkap" id="full_name" required>
        <Input id="full_name" name="full_name" required autoComplete="name" placeholder="Nama lengkap Anda" />
      </FormField>
      <FormField label="Nomor HP / WhatsApp" id="phone" required hint="Untuk bantuan & info penting akun. Tidak ditampilkan ke publik.">
        <Input id="phone" name="phone" type="tel" inputMode="tel" required autoComplete="tel" maxLength={30} placeholder="0812-3456-7890" />
      </FormField>
      <FormField label="Email" id="email" required>
        <Input id="email" name="email" type="email" required autoComplete="email" placeholder="guru@sekolah.sch.id" />
      </FormField>
      <FormField label="Mapel / Bidang" id="subject" hint="Opsional.">
        <Input id="subject" name="subject" maxLength={80} placeholder="Contoh: Matematika" />
      </FormField>
      <div className="grid gap-4 sm:grid-cols-2">
        <FormField label="Password" id="password" required>
          <PasswordInput id="password" name="password" required minLength={8} autoComplete="new-password" placeholder="Min. 8 karakter" />
        </FormField>
        <FormField label="Konfirmasi Password" id="confirm_password" required>
          <PasswordInput id="confirm_password" name="confirm_password" required minLength={8} autoComplete="new-password" placeholder="Ulangi password" />
        </FormField>
      </div>

      <label className="flex gap-3 rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] p-3 text-sm text-[var(--color-text-muted)]">
        <input name="agreement" type="checkbox" required className="mt-0.5 h-4 w-4 rounded accent-[var(--color-primary)]" />
        <span>Saya setuju dengan <a href="/syarat-ketentuan" target="_blank" rel="noopener noreferrer" className="font-medium text-[var(--color-accent-fg)] hover:underline">Syarat &amp; Ketentuan</a> dan <a href="/kebijakan-privasi" target="_blank" rel="noopener noreferrer" className="font-medium text-[var(--color-accent-fg)] hover:underline">Kebijakan Privasi</a>.</span>
      </label>

      <Button type="submit" className="w-full" loading={isPending}>
        {isPending ? "Memproses..." : "Gabung ke Sekolah"}
      </Button>
    </form>
  );
}
