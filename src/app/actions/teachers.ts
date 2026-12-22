"use server";

import { revalidatePath } from "next/cache";
import { createClient, createServiceClient } from "@/lib/supabase/server";
import { getActiveUser, isProfileActive } from "@/lib/auth";
import { recordAuditEvent } from "@/lib/security/audit-log";
import { notify } from "@/lib/notify";
import { teacherQuotaError } from "@/lib/entitlements";
import type { Profile, ProfileStatus } from "@/types";

/** Pesan notifikasi untuk guru saat admin mengubah status akunnya. */
const TEACHER_STATUS_NOTICE: Record<
  TeacherStatusAction,
  { title: string; body: string; href: string | null }
> = {
  approve: {
    title: "Akun guru disetujui",
    body: "Admin menyetujui akun Anda. Dashboard guru kini bisa digunakan.",
    href: "/teacher",
  },
  reactivate: {
    title: "Akun diaktifkan kembali",
    body: "Admin mengaktifkan kembali akun Anda. Selamat datang kembali.",
    href: "/teacher",
  },
  reject: {
    title: "Pengajuan akun ditolak",
    body: "Pengajuan akun guru Anda ditolak admin. Hubungi admin sekolah untuk info lanjut.",
    href: null,
  },
  suspend: {
    title: "Akun dinonaktifkan",
    body: "Akun Anda dinonaktifkan sementara oleh admin. Hubungi admin sekolah.",
    href: null,
  },
};

export type TeacherStatusFilter = ProfileStatus | "all";

export type TeacherStatusAction =
  | "approve"
  | "reject"
  | "suspend"
  | "reactivate";

export type TeacherListItem = Pick<
  Profile,
  | "id"
  | "role"
  | "status"
  | "full_name"
  | "phone"
  | "institution"
  | "subject"
  | "approved_by"
  | "approved_at"
  | "rejected_at"
  | "suspended_at"
  | "institution_id"
  | "created_at"
  | "updated_at"
> & {
  email: string | null;
  /** Nama sekolah (resolve dari institution_id) — tenant pemilik profil. */
  institution_name: string | null;
};

export interface TeacherDirectory {
  teachers: TeacherListItem[];
  /** Semua guru menunggu persetujuan (tanpa saringan status/kata kunci), paling lama dulu. */
  pending: TeacherListItem[];
  stats: Record<ProfileStatus, number> & { total: number };
}

const VALID_STATUS_FILTERS: TeacherStatusFilter[] = [
  "all",
  "pending",
  "active",
  "rejected",
  "suspended",
];

function normalizeStatusFilter(status?: string | null): TeacherStatusFilter {
  if (VALID_STATUS_FILTERS.includes(status as TeacherStatusFilter)) {
    return status as TeacherStatusFilter;
  }

  return "all";
}

async function requireActiveAdmin() {
  const session = await getActiveUser();

  if (
    !session ||
    session.profile.role !== "admin" ||
    !isProfileActive(session.profile)
  ) {
    return null;
  }

  return session;
}

function createStatusPatch(
  action: TeacherStatusAction,
  adminUserId: string
): Partial<Profile> {
  const now = new Date().toISOString();

  if (action === "approve" || action === "reactivate") {
    return {
      status: "active",
      approved_by: adminUserId,
      approved_at: now,
      rejected_at: null,
      suspended_at: null,
      updated_at: now,
    };
  }

  if (action === "reject") {
    return {
      status: "rejected",
      approved_by: null,
      approved_at: null,
      rejected_at: now,
      suspended_at: null,
      updated_at: now,
    };
  }

  return {
    status: "suspended",
    suspended_at: now,
    updated_at: now,
  };
}

function teacherMatchesSearch(teacher: TeacherListItem, query: string) {
  if (!query) return true;
  const normalized = query.toLowerCase();

  return [
    teacher.full_name,
    teacher.email,
    teacher.phone,
    teacher.institution,
    teacher.subject,
  ]
    .filter(Boolean)
    .some((value) => value!.toLowerCase().includes(normalized));
}

export async function getTeacherDirectory(options?: {
  status?: string | null;
  q?: string | null;
}): Promise<TeacherDirectory> {
  const session = await requireActiveAdmin();
  if (!session) {
    return {
      teachers: [],
      pending: [],
      stats: {
        total: 0,
        pending: 0,
        active: 0,
        rejected: 0,
        suspended: 0,
      },
    };
  }

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("profiles")
    .select(
      "id, role, status, full_name, phone, institution, institution_id, subject, approved_by, approved_at, rejected_at, suspended_at, created_at, updated_at"
    )
    .eq("role", "teacher")
    .order("created_at", { ascending: false });

  if (error) {
    console.error("Gagal mengambil daftar guru:", error);
    return {
      teachers: [],
      pending: [],
      stats: {
        total: 0,
        pending: 0,
        active: 0,
        rejected: 0,
        suspended: 0,
      },
    };
  }

  const teachers = (data || []) as Omit<TeacherListItem, "email" | "institution_name">[];
  const serviceClient = createServiceClient();

  // Resolve nama sekolah dari institution_id (tampilkan instansi yg sebenarnya,
  // termasuk guru yang gabung via link undangan — institution teks bebas kosong).
  const instIds = Array.from(new Set(teachers.map((t) => t.institution_id).filter(Boolean))) as string[];
  const nameByInst = new Map<string, string>();
  if (instIds.length > 0) {
    const { data: insts } = await serviceClient.from("institutions").select("id, nama").in("id", instIds);
    for (const i of insts || []) nameByInst.set(i.id as string, (i.nama as string) ?? "");
  }

  const teachersWithEmail = await Promise.all(
    teachers.map(async (teacher) => {
      const { data: authUser } = await serviceClient.auth.admin.getUserById(
        teacher.id
      );

      return {
        ...teacher,
        email: authUser.user?.email ?? null,
        institution_name:
          (teacher.institution_id && nameByInst.get(teacher.institution_id)) || teacher.institution || null,
      } as TeacherListItem;
    })
  );
  const stats = teachersWithEmail.reduce<TeacherDirectory["stats"]>(
    (acc, teacher) => {
      acc.total += 1;
      acc[teacher.status] += 1;
      return acc;
    },
    {
      total: 0,
      pending: 0,
      active: 0,
      rejected: 0,
      suspended: 0,
    }
  );

  const status = normalizeStatusFilter(options?.status);
  const q = (options?.q || "").trim();

  return {
    stats,
    pending: teachersWithEmail.filter((teacher) => teacher.status === "pending").reverse(),
    teachers: teachersWithEmail.filter((teacher) => {
      const statusMatches = status === "all" || teacher.status === status;
      return statusMatches && teacherMatchesSearch(teacher, q);
    }),
  };
}

/**
 * Ubah status akun guru (setujui/tolak/suspend/aktifkan). Menyetujui atau
 * mengaktifkan kembali dicek terhadap kuota akun guru paket sekolah.
 */
export async function changeTeacherStatus(
  teacherId: string,
  action: TeacherStatusAction
): Promise<{ error?: string }> {
  const session = await requireActiveAdmin();
  if (!session) return { error: "Akses ditolak" };

  if (!teacherId || !["approve", "reject", "suspend", "reactivate"].includes(action)) {
    return { error: "Permintaan tidak valid" };
  }

  const supabase = await createClient();
  const { data: target, error: targetError } = await supabase
    .from("profiles")
    .select("id, role, status")
    .eq("id", teacherId)
    .single();

  if (targetError || !target || target.role !== "teacher") {
    return { error: "Guru tidak ditemukan" };
  }

  // Kuota paket: hanya saat guru BERUBAH menjadi aktif.
  if ((action === "approve" || action === "reactivate") && target.status !== "active") {
    const quotaError = await teacherQuotaError(session.profile.institution_id);
    if (quotaError) return { error: quotaError };
  }

  const patch = createStatusPatch(action, session.user.id);
  const { error } = await supabase
    .from("profiles")
    .update(patch)
    .eq("id", teacherId)
    .eq("role", "teacher");

  if (error) {
    console.error("Gagal memperbarui status guru:", error);
    return { error: "Gagal memperbarui status guru" };
  }

  await recordAuditEvent({
    eventType: "teacher_status_updated",
    actorUserId: session.user.id,
    metadata: {
      teacher_id: teacherId,
      previous_status: target.status,
      next_status: patch.status,
      action,
    },
  });

  // Beri tahu guru ybs (in-app). Same-tenant: institusi guru = institusi admin.
  const notice = TEACHER_STATUS_NOTICE[action];
  await notify({
    userId: teacherId,
    institutionId: session.profile.institution_id ?? null,
    type: "account",
    title: notice.title,
    body: notice.body,
    href: notice.href,
  });

  revalidatePath("/admin/teachers");
  revalidatePath("/admin");
  return {};
}

/** Hapus akun guru secara permanen (profil + akun auth). Hanya admin di institusi yang sama. */
export async function deleteTeacher(formData: FormData): Promise<{ error?: string }> {
  const session = await requireActiveAdmin();
  if (!session) return { error: "Akses ditolak." };

  const teacherId = formData.get("teacher_id");
  if (typeof teacherId !== "string" || !teacherId) return { error: "Data guru tidak valid." };
  if (teacherId === session.user.id) return { error: "Tidak bisa menghapus akun sendiri." };

  // RLS pada session client memastikan admin hanya bisa melihat guru di institusinya.
  const supabase = await createClient();
  const { data: target, error: targetError } = await supabase
    .from("profiles")
    .select("id, role, status, full_name")
    .eq("id", teacherId)
    .single();

  if (targetError || !target || target.role !== "teacher") {
    return { error: "Guru tidak ditemukan atau bukan akun guru." };
  }

  const svc = createServiceClient();

  // Hapus profil dulu (akan gagal bila masih ada relasi yang membatasi, mis. ujian).
  const { error: delProfileErr } = await svc
    .from("profiles")
    .delete()
    .eq("id", teacherId)
    .eq("role", "teacher");

  if (delProfileErr) {
    console.error("Gagal hapus profil guru:", delProfileErr);
    if (delProfileErr.code === "23503") {
      return { error: "Guru ini masih memiliki data terkait (mis. ujian). Hapus/alihkan data tersebut dulu." };
    }
    return { error: "Gagal menghapus akun guru. Coba lagi." };
  }

  // Hapus akun auth-nya.
  const { error: delAuthErr } = await svc.auth.admin.deleteUser(teacherId);
  if (delAuthErr) {
    console.error("Gagal hapus akun auth guru:", delAuthErr);
    // Profil sudah terhapus; akun auth menyusul. Tidak menggagalkan operasi.
  }

  await recordAuditEvent({
    eventType: "teacher_deleted",
    actorUserId: session.user.id,
    metadata: { teacher_id: teacherId, previous_status: target.status, full_name: target.full_name },
  });

  revalidatePath("/admin/teachers");
  revalidatePath("/admin");
  return {};
}
