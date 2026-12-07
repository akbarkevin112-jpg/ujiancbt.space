/* eslint-disable @next/next/no-img-element */
"use client";

import { useActionState, useEffect, useRef, useState, useTransition, type ChangeEvent } from "react";
import { Card } from "@/components/ui/card";
import Button from "@/components/ui/button";
import Badge from "@/components/ui/badge";
import { FormField } from "@/components/ui/form-field";
import { PasswordInput } from "@/components/ui/password-input";
import { useToast } from "@/components/ui/toast";
import { SCHOOL_BRAND_CHANGED } from "@/components/layout/useDashboardIdentity";
import {
  changePassword,
  removeProfilePhoto,
  updateProfilePhoto,
  type ChangePasswordState,
} from "@/app/actions/account";

/** Foto asli boleh besar (kamera HP); yang dikirim hanya hasil perkecilan. */
const MAX_SOURCE_BYTES = 15 * 1024 * 1024;
const AVATAR_SIZE = 256;

/** Potong persegi di tengah lalu perkecil ke 256 px (WEBP, JPEG bila tak didukung). */
async function resizeAvatar(file: File): Promise<Blob> {
  const bitmap = await createImageBitmap(file);
  const side = Math.min(bitmap.width, bitmap.height);
  const sx = (bitmap.width - side) / 2;
  const sy = (bitmap.height - side) / 2;
  const canvas = document.createElement("canvas");
  canvas.width = AVATAR_SIZE;
  canvas.height = AVATAR_SIZE;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("canvas");
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(bitmap, sx, sy, side, side, 0, 0, AVATAR_SIZE, AVATAR_SIZE);
  bitmap.close();

  const toBlob = (type: string) =>
    new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, type, 0.85));
  const webp = await toBlob("image/webp");
  if (webp && webp.type === "image/webp") return webp;
  const jpeg = await toBlob("image/jpeg");
  if (!jpeg) throw new Error("encode");
  return jpeg;
}

export interface AccountSettingsProps {
  fullName: string;
  email: string;
  roleLabel: string;
  schoolName: string | null;
  avatarUrl: string | null;
  /** false = akun hanya masuk lewat Google (belum punya kata sandi). */
  hasPassword: boolean;
}

export default function AccountSettings(props: AccountSettingsProps) {
  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
      <ProfilePhotoCard {...props} />
      <PasswordCard hasPassword={props.hasPassword} />
    </div>
  );
}

function ProfilePhotoCard({ fullName, email, roleLabel, schoolName, avatarUrl: initialAvatar }: AccountSettingsProps) {
  const toast = useToast();
  const fileInput = useRef<HTMLInputElement>(null);
  const [avatarUrl, setAvatarUrl] = useState(initialAvatar);
  const [uploading, setUploading] = useState(false);
  const [removing, startRemove] = useTransition();

  const handleFile = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      toast.error("File harus berupa foto.");
      return;
    }
    if (file.size > MAX_SOURCE_BYTES) {
      toast.error("Ukuran foto maksimal 15 MB.");
      return;
    }

    setUploading(true);
    try {
      let blob: Blob;
      try {
        blob = await resizeAvatar(file);
      } catch {
        toast.error("Foto tidak bisa dibaca. Coba foto JPG atau PNG lain.");
        return;
      }
      const body = new FormData();
      body.append("foto", blob, blob.type === "image/webp" ? "foto.webp" : "foto.jpg");
      const result = await updateProfilePhoto(body);
      if (result.error) {
        toast.error(result.error);
        return;
      }
      setAvatarUrl(result.avatarUrl ?? null);
      window.dispatchEvent(new Event(SCHOOL_BRAND_CHANGED));
      toast.success("Foto profil tersimpan.");
    } catch {
      toast.error("Gagal mengunggah foto. Periksa koneksi lalu coba lagi.");
    } finally {
      setUploading(false);
    }
  };

  const handleRemove = () =>
    startRemove(async () => {
      const result = await removeProfilePhoto();
      if (result.error) {
        toast.error(result.error);
        return;
      }
      setAvatarUrl(null);
      window.dispatchEvent(new Event(SCHOOL_BRAND_CHANGED));
      toast.success("Foto profil dihapus.");
    });

  return (
    <Card>
      <h2 className="text-lg font-bold">Foto Profil</h2>
      <p className="mt-1 text-sm text-[var(--color-text-muted)]">Tampil di pojok kanan atas aplikasi.</p>

      <div className="mt-5 flex flex-col gap-5 sm:flex-row sm:items-center">
        <div className="flex h-28 w-28 shrink-0 items-center justify-center overflow-hidden rounded-full border border-[var(--color-border)] bg-gradient-brand text-4xl font-bold uppercase text-white shadow-token-sm">
          {avatarUrl ? (
            <img src={avatarUrl} alt={`Foto profil ${fullName}`} className="h-full w-full object-cover" />
          ) : (
            fullName.charAt(0)
          )}
        </div>
        <div className="min-w-0 space-y-3">
          <div className="min-w-0">
            <p className="truncate text-base font-semibold">{fullName}</p>
            <p className="truncate text-sm text-[var(--color-text-muted)]">{email}</p>
            <div className="mt-1.5 flex flex-wrap items-center gap-2">
              <Badge variant="success">{roleLabel}</Badge>
              {schoolName && <span className="text-xs text-[var(--color-text-muted)]">{schoolName}</span>}
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            <input
              ref={fileInput}
              type="file"
              accept="image/png,image/jpeg,image/webp"
              className="hidden"
              onChange={handleFile}
            />
            <Button
              type="button"
              size="sm"
              loading={uploading}
              disabled={uploading || removing}
              onClick={() => fileInput.current?.click()}
            >
              {avatarUrl ? "Ganti Foto" : "Unggah Foto"}
            </Button>
            {avatarUrl && (
              <Button
                type="button"
                size="sm"
                variant="secondary"
                loading={removing}
                disabled={uploading || removing}
                onClick={handleRemove}
              >
                Hapus Foto
              </Button>
            )}
          </div>
          <p className="text-xs text-[var(--color-text-muted)]">
            JPG, PNG, atau WEBP. Foto otomatis dipotong persegi dan diperkecil.
          </p>
        </div>
      </div>
    </Card>
  );
}

function PasswordCard({ hasPassword }: { hasPassword: boolean }) {
  const toast = useToast();
  const formRef = useRef<HTMLFormElement>(null);
  const [state, formAction, isPending] = useActionState<ChangePasswordState, FormData>(changePassword, {});

  useEffect(() => {
    if (state.success) {
      formRef.current?.reset();
      toast.success(state.success);
    }
    // toast dari hook stabil; hanya bereaksi pada hasil baru.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state]);

  return (
    <Card>
      <h2 className="text-lg font-bold">{hasPassword ? "Ganti Kata Sandi" : "Buat Kata Sandi"}</h2>
      <p className="mt-1 text-sm text-[var(--color-text-muted)]">
        {hasPassword
          ? "Masukkan kata sandi saat ini, lalu kata sandi baru."
          : "Akun ini masuk lewat Google. Buat kata sandi agar bisa masuk juga dengan email."}
      </p>

      <form ref={formRef} action={formAction} className="mt-5 space-y-4">
        {state.error && (
          <div className="rounded-[var(--radius-lg)] border border-[var(--color-danger)]/30 bg-[var(--color-danger-bg)] px-4 py-3 text-sm text-[var(--color-danger-fg)]">
            {state.error}
          </div>
        )}
        {state.success && (
          <div className="rounded-[var(--radius-lg)] border border-[var(--color-success)]/30 bg-[var(--color-success-bg)] px-4 py-3 text-sm text-[var(--color-success-fg)]">
            {state.success}
          </div>
        )}

        {hasPassword && (
          <FormField label="Kata sandi saat ini" id="current_password" required>
            <PasswordInput id="current_password" name="current_password" autoComplete="current-password" required />
          </FormField>
        )}
        <FormField label="Kata sandi baru" id="new_password" hint="8–72 karakter." required>
          <PasswordInput
            id="new_password"
            name="new_password"
            autoComplete="new-password"
            minLength={8}
            maxLength={72}
            required
          />
        </FormField>
        <FormField label="Ulangi kata sandi baru" id="confirm_password" required>
          <PasswordInput
            id="confirm_password"
            name="confirm_password"
            autoComplete="new-password"
            minLength={8}
            maxLength={72}
            required
          />
        </FormField>

        <Button type="submit" loading={isPending} disabled={isPending}>
          {hasPassword ? "Simpan Kata Sandi Baru" : "Buat Kata Sandi"}
        </Button>
      </form>
    </Card>
  );
}
