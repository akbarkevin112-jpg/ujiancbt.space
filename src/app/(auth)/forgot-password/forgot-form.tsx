"use client";

import { useActionState } from "react";
import { requestPasswordReset, type AuthActionResult } from "@/app/(auth)/actions";
import { FormField, Input } from "@/components/ui/form-field";
import Button from "@/components/ui/button";
import { Alert } from "@/components/ui/error-state";

export default function ForgotForm() {
  const [state, formAction, isPending] = useActionState<AuthActionResult, FormData>(requestPasswordReset, {});

  return (
    <form action={formAction} className="space-y-4">
      {state.error && <Alert variant="error">{state.error}</Alert>}
      {state.success ? (
        <Alert variant="success">{state.success}</Alert>
      ) : (
        <>
          <FormField label="Email" id="email" required>
            <Input id="email" name="email" type="email" required autoComplete="email" placeholder="Email akun Anda" />
          </FormField>
          <Button type="submit" className="w-full" loading={isPending}>
            {isPending ? "Mengirim…" : "Kirim tautan atur ulang"}
          </Button>
        </>
      )}
    </form>
  );
}
