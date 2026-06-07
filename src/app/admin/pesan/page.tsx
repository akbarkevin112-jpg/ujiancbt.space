import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getActiveUser, isProfileActive } from "@/lib/auth";
import { getChatContacts } from "@/app/actions/chat";
import DashboardLayout from "@/components/layout/dashboard-layout";
import ChatPanel from "@/components/chat/ChatPanel";

export const metadata: Metadata = { title: "Pesan — Admin" };

export default async function AdminPesanPage({
  searchParams,
}: {
  searchParams: Promise<{ su?: string }>;
}) {
  const session = await getActiveUser();
  if (!session) redirect("/login");
  if (!isProfileActive(session.profile)) redirect("/pending-approval");
  if (session.profile.role !== "admin") redirect("/unauthorized");

  const sp = await searchParams;
  const contacts = await getChatContacts();

  return (
    <DashboardLayout role="admin" userName={session.profile.full_name}>
      <div className="mb-4">
        <h1 className="text-2xl font-bold">Pesan</h1>
        <p className="text-sm text-[var(--color-text-muted)]">
          Chat dengan guru di sekolahmu, atau hubungi Super Admin.
        </p>
      </div>
      <ChatPanel
        meId={session.user.id}
        contacts={contacts}
        showContactSuperAdmin
        initialOpenSuperAdmin={sp.su === "1"}
      />
    </DashboardLayout>
  );
}
