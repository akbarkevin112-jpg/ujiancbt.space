"use client";

import { useActionState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { completeSchoolSetupAction } from "@/app/(auth)/onboarding-actions";
import type { AuthActionResult } from "@/app/(auth)/actions";
import { FormField, Input } from "@/components/ui/form-field";
import Button from "@/components/ui/button";
import { Alert } from "@/components/ui/error-state";

export default function CompleteSchoolForm({ defaultName }: { defaultName?: string }) {
  const [state, formAction, isPending] = useActionState<AuthActionResult, FormData>(completeSchoolSetupAction, {});
  const router = useRouter();

  useEffect(() => {
    if (state.redirectUrl) router.push(state.redirectUrl);
  }, [state.redirectUrl, router]);

  return (
    <form action={formAction} className="space-y-4">
      {state.error && <Alert variant="error">{state.error}</Alert>}
      <FormField label="Nama Sekolah" id="school_name" required>
        <Input id="school_name" name="school_name" required minLength={3} maxLength={120} placeholder="Contoh: SMA Negeri 1 Bandung" />
      </FormField>
      <FormField label="Nama Anda (Admin)" id="full_name" required>
        <Input id="full_name" name="full_name" required defaultValue={defaultName} placeholder="Nama lengkap" />
      </FormField>
      <FormField label="Nomor HP / WhatsApp" id="phone" required hint="Untuk bantuan & info penting akun. Tidak ditampilkan ke publik.">
        <Input id="phone" name="phone" type="tel" inputMode="tel" required autoComplete="tel" maxLength={30} placeholder="0812-3456-7890" />
      </FormField>
      <Button type="submit" className="w-full" loading={isPending}>
        {isPending ? "Menyiapkan…" : "Buat Sekolah & Mulai"}
      </Button>
    </form>
  );
}
