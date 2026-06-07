// Aturan akses chat (murni, dapat diuji). Ditegakkan di server action.
//
// Aturan:
// - Super admin: boleh chat siapa saja.
// - Admin: boleh chat anggota institusinya sendiri (guru/admin) DAN super admin.
// - Guru: HANYA boleh chat admin di institusinya. Tidak boleh ke super admin
//   maupun ke guru lain.

import type { UserRole } from "@/types";

export interface ChatPartyRef {
  role: UserRole;
  institutionId: string | null;
}

export function chatAccessAllowed(initiator: ChatPartyRef, target: ChatPartyRef): boolean {
  if (initiator.role === "super_admin") return true;
  if (target.role === "super_admin") return initiator.role === "admin"; // hanya admin → super admin

  if (initiator.role === "admin") {
    // Admin → anggota sekolah yang sama (guru atau admin lain).
    return (
      (target.role === "teacher" || target.role === "admin") &&
      !!initiator.institutionId &&
      target.institutionId === initiator.institutionId
    );
  }

  if (initiator.role === "teacher") {
    // Guru → admin di sekolah yang sama saja.
    return (
      target.role === "admin" &&
      !!initiator.institutionId &&
      target.institutionId === initiator.institutionId
    );
  }

  return false;
}
