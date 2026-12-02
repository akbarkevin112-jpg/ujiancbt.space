"use client";

import { useActionState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { completePhoneAction } from "@/app/(auth)/onboarding-actions";
import type { AuthActionResult } from "@/app/(auth)/actions";
import { FormField, Input } from "@/components/ui/form-field";
import Button from "@/components/ui/button";
import { Alert } from "@/components/ui/error-state";

export default function PhoneForm({ next }: { next: string }) {
  const [state, formAction, isPending] = useActionState<AuthActionResult, FormData>(completePhoneAction, {});
  const router = useRouter();

  useEffect(() => {
    if (state.redirectUrl) router.push(state.redirectUrl);
  }, [state.redirectUrl, router]);

  return (
    <form action={formAction} className="space-y-4">
      {state.error && <Alert variant="error">{state.error}</Alert>}
      <input type="hidden" name="next" value={next} />
      <FormField label="Nomor HP / WhatsApp" id="phone" required hint="Contoh: 0812-3456-7890">
        <Input id="phone" name="phone" type="tel" inputMode="tel" required autoComplete="tel" maxLength={30} placeholder="0812-3456-7890" />
      </FormField>
      <Button type="submit" className="w-full" loading={isPending}>
        {isPending ? "Menyimpan…" : "Simpan & Lanjut"}
      </Button>
    </form>
  );
}
