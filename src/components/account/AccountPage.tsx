import { getSchoolBranding } from "@/app/actions/school";
import AccountSettings from "@/components/account/AccountSettings";
import ActiveDevices from "@/components/account/ActiveDevices";
import AppearanceCard from "@/components/account/AppearanceCard";
import DashboardLayout from "@/components/layout/dashboard-layout";
import PageHeader from "@/components/ui/page-header";
import type { ActiveSession } from "@/lib/auth";
import { listMyDevices } from "@/lib/services/login-devices";
import { createClient } from "@/lib/supabase/server";

const ROLE_LABELS: Record<string, string> = {
  admin: "Admin Sekolah",
  teacher: "Guru",
  teacher_solo: "Guru Mandiri",
  super_admin: "Super Admin",
};

/** Isi halaman "Akun Saya" (foto profil, kata sandi, perangkat) untuk shell admin & guru. */
export default async function AccountPage({
  session,
  role,
}: {
  session: ActiveSession;
  role: "admin" | "teacher";
}) {
  const supabase = await createClient();
  const [{ data: authData }, branding, myDevices] = await Promise.all([
    supabase.auth.getUser(),
    getSchoolBranding(),
    listMyDevices(supabase),
  ]);
  const providers = authData.user?.app_metadata?.providers;
  const hasPassword = Array.isArray(providers)
    ? providers.includes("email")
    : authData.user?.app_metadata?.provider === "email";

  return (
    <DashboardLayout
      role={role}
      isSolo={session.profile.role === "teacher_solo"}
      userName={session.profile.full_name}
    >
      <div className="space-y-6">
        <PageHeader
          title="Akun saya"
          description="Foto profil, kata sandi, tampilan, dan perangkat yang sedang masuk ke akun Anda."
        />
        <AccountSettings
          fullName={session.profile.full_name}
          email={session.user.email || authData.user?.email || ""}
          roleLabel={ROLE_LABELS[session.profile.role] ?? "Pengguna"}
          schoolName={session.profile.role === "teacher_solo" ? null : branding.nama}
          avatarUrl={session.profile.avatar_url ?? null}
          hasPassword={hasPassword}
        />
        <AppearanceCard />
        <ActiveDevices
          // Daftar baru dari server (mis. sesudah ganti kata sandi) → pasang ulang.
          key={myDevices.devices.map((d) => d.id).join(",")}
          initialDevices={myDevices.devices}
          available={myDevices.available}
          limited={session.profile.role === "admin"}
        />
      </div>
    </DashboardLayout>
  );
}
