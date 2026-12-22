// Guru yang bergabung lewat link undangan saat kuota akun guru paket penuh:
// akunnya tetap dibuat (status pending) dan admin sekolah diberi tahu.

import { createServiceClient } from "@/lib/supabase/server";
import { notifyMany } from "@/lib/notify";

export async function notifyAdminsTeacherWaiting(institutionId: string, teacherName: string): Promise<void> {
  try {
    const svc = createServiceClient();
    const { data: admins } = await svc
      .from("profiles")
      .select("id")
      .eq("institution_id", institutionId)
      .eq("role", "admin")
      .eq("status", "active");
    const ids = ((admins as { id: string }[] | null) ?? []).map((a) => a.id);
    if (ids.length === 0) return;
    await notifyMany(
      ids.map((userId) => ({
        userId,
        institutionId,
        type: "account" as const,
        title: "Kuota akun guru penuh",
        body: `${teacherName} bergabung lewat link undangan, tapi kuota akun guru paket sudah penuh. Akunnya menunggu di halaman Guru.`,
        href: "/admin/teachers",
      }))
    );
  } catch (err) {
    console.error("Gagal memberi tahu admin soal kuota guru:", err);
  }
}
