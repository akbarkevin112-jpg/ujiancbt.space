"use client";

import { useActionState, useEffect } from "react";
import { Card } from "@/components/ui/card";
import { FormField, Input } from "@/components/ui/form-field";
import { PasswordInput } from "@/components/ui/password-input";
import Button from "@/components/ui/button";
import { Alert } from "@/components/ui/error-state";
import { useToast } from "@/components/ui/toast";
import {
  updateMyProfile,
  changeMyPassword,
  type AccountActionResult,
  type MyAccount,
} from "@/app/actions/account";

const initialState: AccountActionResult = {};

export default function AccountSettings({ account }: { account: MyAccount }) {
  const toast = useToast();

  const [profileState, profileAction, profilePending] = useActionState<AccountActionResult, FormData>(
    updateMyProfile,
    initialState
  );
  useEffect(() => {
    if (profileState.success) toast.success(profileState.success);
  }, [profileState.success, toast]);

  const [passwordState, passwordAction, passwordPending] = useActionState<AccountActionResult, FormData>(
    changeMyPassword,
    initialState
  );
  useEffect(() => {
    if (passwordState.success) toast.success(passwordState.success);
  }, [passwordState.success, toast]);

  return (
    <div className="max-w-2xl space-y-6">
      <Card className="space-y-4">
        <div>
          <h2 className="text-lg font-bold">Informasi Profil</h2>
          <p className="mt-1 text-sm text-[var(--color-text-muted)]">Nama & kontak yang tampil di portal.</p>
        </div>
        <form action={profileAction} className="space-y-4" key={profileState.success ? "saved" : "form"}>
          {profileState.error && <Alert variant="error">{profileState.error}</Alert>}

          <FormField label="Nama Lengkap" id="full_name" required>
            <Input id="full_name" name="full_name" required defaultValue={account.fullName} maxLength={100} />
          </FormField>

          <FormField label="Email" id="email" hint="Email tidak bisa diubah sendiri. Hubungi super admin bila perlu ganti.">
            <Input id="email" value={account.email} disabled readOnly className="opacity-60" />
          </FormField>

          <FormField label="Nomor HP / WhatsApp" id="phone">
            <Input id="phone" name="phone" defaultValue={account.phone} maxLength={30} placeholder="0812xxxxxxx" />
          </FormField>

          {account.showSubject && (
            <FormField label="Mata Pelajaran" id="subject">
              <Input id="subject" name="subject" defaultValue={account.subject} maxLength={80} placeholder="Mis. Matematika" />
            </FormField>
          )}

          <Button type="submit" loading={profilePending}>
            {profilePending ? "Menyimpan…" : "Simpan Profil"}
          </Button>
        </form>
      </Card>

      <Card className="space-y-4">
        <div>
          <h2 className="text-lg font-bold">Ganti Password</h2>
          <p className="mt-1 text-sm text-[var(--color-text-muted)]">
            Masukkan password saat ini untuk konfirmasi, lalu isi password baru.
          </p>
        </div>
        <form action={passwordAction} className="space-y-4" key={passwordState.success ? "changed" : "form"}>
          {passwordState.error && <Alert variant="error">{passwordState.error}</Alert>}

          <FormField label="Password Saat Ini" id="current_password" required>
            <PasswordInput id="current_password" name="current_password" required autoComplete="current-password" />
          </FormField>
          <FormField label="Password Baru" id="new_password" required hint="Minimal 8 karakter.">
            <PasswordInput id="new_password" name="new_password" required minLength={8} autoComplete="new-password" />
          </FormField>
          <FormField label="Ulangi Password Baru" id="confirm_password" required>
            <PasswordInput id="confirm_password" name="confirm_password" required minLength={8} autoComplete="new-password" />
          </FormField>

          <Button type="submit" loading={passwordPending}>
            {passwordPending ? "Menyimpan…" : "Ganti Password"}
          </Button>
        </form>
      </Card>
    </div>
  );
}
