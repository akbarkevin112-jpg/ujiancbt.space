"use server";

import { revalidatePath } from "next/cache";
import { getActiveUser } from "@/lib/auth";
import { getEffectivePlan } from "@/lib/plan";
import { isAllowedLogoUrl, resolveSchoolLogo } from "@/lib/school-logo";
import { recordAuditEvent } from "@/lib/security/audit-log";
import { requireTenantManager } from "@/lib/subscription-shared";
import { createServiceClient } from "@/lib/supabase/server";
import type { Institution } from "@/types";

export interface SchoolProfile {
  nama: string;
  /** Logo tersimpan, termasuk saat paket sedang tidak mencakup logo. */
  logoUrl: string | null;
  canUseLogo: boolean;
  planLabel: string;
}

export interface SchoolBranding {
  nama: string | null;
  logoUrl: string | null;
  /** Foto profil pengguna yang sedang login (null = tampilkan inisial). */
  avatarUrl: string | null;
}

async function loadInstitution(institutionId: string): Promise<Institution | null> {
  const svc = createServiceClient();
  const { data } = await svc.from("institutions").select("*").eq("id", institutionId).maybeSingle();
  return (data as Institution | null) ?? null;
}

/** Data halaman Profil Sekolah (khusus admin sekolah). */
export async function getSchoolProfile(): Promise<{ data?: SchoolProfile; error?: string }> {
  const guard = await requireTenantManager();
  if (!guard.ok) return { error: guard.error };
  if (guard.institutionType !== "school") return { error: "Profil sekolah hanya untuk akun sekolah." };

  const institution = await loadInstitution(guard.institutionId);
  if (!institution) return { error: "Sekolah tidak ditemukan." };

  const plan = getEffectivePlan(institution);
  return {
    data: {
      nama: institution.nama,
      logoUrl: institution.logo_url ?? null,
      canUseLogo: plan.limits.canSchoolLogo,
      planLabel: plan.label,
    },
  };
}

/** Simpan logo baru, atau hapus dengan null. Menghapus selalu boleh walau paket turun. */
export async function updateSchoolLogo(logoUrl: string | null): Promise<{ success?: boolean; error?: string }> {
  const guard = await requireTenantManager();
  if (!guard.ok) return { error: guard.error };
  if (guard.institutionType !== "school") return { error: "Logo sekolah hanya untuk akun sekolah." };

  const institution = await loadInstitution(guard.institutionId);
  if (!institution) return { error: "Sekolah tidak ditemukan." };

  if (logoUrl !== null) {
    if (!getEffectivePlan(institution).limits.canSchoolLogo) return { error: "Logo sekolah tersedia di paket Pro." };
    if (!isAllowedLogoUrl(logoUrl, process.env.NEXT_PUBLIC_SUPABASE_URL)) return { error: "File logo tidak valid. Unggah ulang." };
  }

  const svc = createServiceClient();
  const { error } = await svc.from("institutions").update({ logo_url: logoUrl }).eq("id", guard.institutionId);
  if (error) return { error: "Gagal menyimpan logo." };

  await recordAuditEvent({
    eventType: logoUrl ? "school_logo_updated" : "school_logo_removed",
    actorUserId: guard.userId,
    metadata: { institutionId: guard.institutionId },
  });
  revalidatePath("/admin/sekolah");
  return { success: true };
}

/** Identitas sekolah untuk sidebar dashboard (admin & guru). */
export async function getSchoolBranding(): Promise<SchoolBranding> {
  const session = await getActiveUser();
  // Ikut di sini (profil sudah dibaca) supaya foto profil di header tidak
  // menambah request baru per halaman.
  const avatarUrl = session?.profile.avatar_url ?? null;
  const institutionId = session?.profile.institution_id;
  if (!institutionId) return { nama: null, logoUrl: null, avatarUrl };
  const institution = await loadInstitution(institutionId);
  return { nama: institution?.nama ?? null, logoUrl: resolveSchoolLogo(institution), avatarUrl };
}
