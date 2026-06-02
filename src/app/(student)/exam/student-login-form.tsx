"use client";

import { useActionState } from "react";
import { studentLoginAction, type StudentActionResponse } from "@/app/(student)/actions";
import { FormField, Input } from "@/components/ui/form-field";
import Button from "@/components/ui/button";
import { Alert } from "@/components/ui/error-state";

export default function StudentLoginForm() {
  const [state, formAction, isPending] = useActionState<StudentActionResponse, FormData>(
    studentLoginAction,
    {}
  );

  return (
    <form action={formAction} className="space-y-4">
      {state.error && <Alert variant="error">{state.error}</Alert>}

      <FormField label="Nama Lengkap" id="nama" required>
        <Input
          id="nama"
          name="nama"
          type="text"
          required
          autoComplete="name"
          placeholder="Masukkan nama lengkap"
          className="!py-3"
        />
      </FormField>

      <FormField label="Kelas" id="kelas" required>
        <Input
          id="kelas"
          name="kelas"
          type="text"
          required
          placeholder="Contoh: XII IPA 1"
          className="!py-3"
        />
      </FormField>

      <FormField label="Token Ujian" id="token" required>
        <Input
          id="token"
          name="token"
          type="text"
          required
          placeholder="Masukkan 6 digit token"
          className="!py-3 text-center font-mono text-lg font-bold uppercase tracking-[0.3em] placeholder:font-sans placeholder:text-base placeholder:font-normal placeholder:normal-case placeholder:tracking-normal"
        />
      </FormField>

      <Button type="submit" size="lg" className="mt-2 w-full" loading={isPending}>
        {isPending ? "Memproses..." : "Masuk Ujian"}
      </Button>
    </form>
  );
}
