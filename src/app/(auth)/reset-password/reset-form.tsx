"use client";

import { useActionState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { updatePassword, type AuthActionResult } from "@/app/(auth)/actions";
import { FormField } from "@/components/ui/form-field";
import { PasswordInput } from "@/components/ui/password-input";
import Button from "@/components/ui/button";
import { Alert } from "@/components/ui/error-state";

export default function ResetForm() {
  const [state, formAction, isPending] = useActionState<AuthActionResult, FormData>(updatePassword, {});
  const router = useRouter();

  useEffect(() => {
    if (state.redirectUrl) router.push(state.redirectUrl);
  }, [state.redirectUrl, router]);

  return (
    <form action={formAction} className="space-y-4">
      {state.error && <Alert variant="error">{state.error}</Alert>}
      <FormField label="Kata sandi baru" id="password" required>
        <PasswordInput id="password" name="password" required minLength={8} autoComplete="new-password" placeholder="Minimal 8 karakter" />
      </FormField>
      <FormField label="Ulangi kata sandi baru" id="confirm_password" required>
        <PasswordInput id="confirm_password" name="confirm_password" required minLength={8} autoComplete="new-password" placeholder="Ketik ulang kata sandi" />
      </FormField>
      <Button type="submit" className="w-full" loading={isPending}>
        {isPending ? "Menyimpan…" : "Simpan kata sandi baru"}
      </Button>
    </form>
  );
}
