/* eslint-disable @next/next/no-img-element */
"use client";

import { useActionState, useEffect, useRef, useState, useTransition, type ChangeEvent } from "react";
import { Card } from "@/components/ui/card";
import Button from "@/components/ui/button";
import Icon from "@/components/ui/icon";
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

export interface ProfilePhotoCardProps {
  fullName: string;
  email: string;
  roleLabel: string;
  schoolName: string | null;
  avatarUrl: string | null;
}

export function ProfilePhotoCard({ fullName, email, roleLabel, schoolName, avatarUrl: initialAvatar }: ProfilePhotoCardProps) {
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

  const rows: Array<[string, string]> = [
    ["Nama", fullName],
    ["Email", email],
    ["Peran", roleLabel],
    ...(schoolName ? ([["Sekolah", schoolName]] as Array<[string, string]>) : []),
  ];

  return (
    <Card>
      <h2 className="text-lg font-semibold">Foto profil</h2>
      <p className="mt-0.5 text-[15px] text-[var(--color-text-muted)]">Tampil di pojok kanan atas aplikasi.</p>

      <div className="mt-4 flex flex-wrap items-center gap-4">
        <div className="flex h-[72px] w-[72px] shrink-0 items-center justify-center overflow-hidden rounded-full bg-[var(--color-nav)] text-2xl font-semibold uppercase text-white">
          {avatarUrl ? (
            <img src={avatarUrl} alt={`Foto profil ${fullName}`} className="h-full w-full object-cover" />
          ) : (
            fullName.charAt(0)
          )}
        </div>
        <div className="min-w-0 flex-[1_1_220px]">
          <input
            ref={fileInput}
            type="file"
            accept="image/png,image/jpeg,image/webp"
            className="hidden"
            onChange={handleFile}
          />
          <div className="flex flex-wrap gap-2">
            <Button
              type="button"
              size="sm"
              variant="secondary"
              icon={<Icon name="upload" size={15} />}
              loading={uploading}
              disabled={uploading || removing}
              onClick={() => fileInput.current?.click()}
            >
              {avatarUrl ? "Ganti foto" : "Unggah foto"}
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
                Hapus
              </Button>
            )}
          </div>
          <p className="mt-2 text-sm text-[var(--color-text-muted)]">
            JPG, PNG, atau WEBP, paling besar 15 MB. Otomatis dipotong persegi.
          </p>
        </div>
      </div>

      <dl className="mt-5">
        {rows.map(([label, value]) => (
          <div
            key={label}
            className="flex justify-between gap-3 border-t border-[var(--color-border)] py-2.5 text-[15px]"
          >
            <dt className="shrink-0 text-[var(--color-text-muted)]">{label}</dt>
            <dd className="min-w-0 break-words text-right font-medium">{value}</dd>
          </div>
        ))}
      </dl>
    </Card>
  );
}

export function PasswordCard({ hasPassword }: { hasPassword: boolean }) {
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
      <h2 className="text-lg font-semibold">{hasPassword ? "Kata sandi" : "Buat kata sandi"}</h2>
      <p className="mt-0.5 text-[15px] text-[var(--color-text-muted)]">
        {hasPassword
          ? "Masukkan kata sandi saat ini, lalu kata sandi baru."
          : "Akun ini masuk lewat Google. Buat kata sandi agar bisa masuk juga dengan email."}
      </p>

      <form ref={formRef} action={formAction} className="mt-4 space-y-4">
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
        <div className="grid gap-4 sm:grid-cols-2">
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
        </div>

        <Button type="submit" variant="secondary" loading={isPending} disabled={isPending}>
          {hasPassword ? "Simpan kata sandi baru" : "Buat kata sandi"}
        </Button>
      </form>
    </Card>
  );
}
