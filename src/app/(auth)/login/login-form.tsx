"use client";

import { useActionState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { loginAction, type AuthActionResult } from "@/app/(auth)/actions";
import { FormField, Input } from "@/components/ui/form-field";
import { PasswordInput } from "@/components/ui/password-input";
import Button from "@/components/ui/button";
import { Alert } from "@/components/ui/error-state";

const initialState: AuthActionResult = {};

export default function LoginForm() {
  const [state, formAction, isPending] = useActionState(
    loginAction,
    initialState
  );
  const router = useRouter();

  useEffect(() => {
    if (state.redirectUrl) {
      router.push(state.redirectUrl);
    }
  }, [state.redirectUrl, router]);

  return (
    <form action={formAction} className="w-full space-y-5">
      {state.error && <Alert variant="error">{state.error}</Alert>}

      <FormField label="Email" id="email" required>
        <Input
          id="email"
          name="email"
          type="email"
          required
          autoComplete="email"
          placeholder="admin@srma14.sch.id"
          suppressHydrationWarning
        />
      </FormField>

      <FormField label="Password" id="password" required>
        <PasswordInput
          id="password"
          name="password"
          required
          autoComplete="current-password"
          placeholder="••••••••"
          suppressHydrationWarning
        />
      </FormField>

      <Button type="submit" className="w-full" loading={isPending} suppressHydrationWarning>
        {isPending ? "Memproses..." : "Masuk"}
      </Button>
    </form>
  );
}
