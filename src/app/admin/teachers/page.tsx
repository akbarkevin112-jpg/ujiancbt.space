import type { Metadata } from "next";
import { redirect } from "next/navigation";
import {
  getTeacherDirectory,
  type TeacherStatusFilter,
} from "@/app/actions/teachers";
import TeacherApprovalTable from "@/components/admin/TeacherApprovalTable";
import InviteManager from "@/components/admin/InviteManager";
import DashboardLayout from "@/components/layout/dashboard-layout";
import { getActiveUser, isProfileActive } from "@/lib/auth";
import { listTeacherInvites } from "@/app/actions/invites";

export const metadata: Metadata = {
  title: "Approval Guru - Admin",
};

const validStatusFilters: TeacherStatusFilter[] = [
  "all",
  "pending",
  "active",
  "rejected",
  "suspended",
];

function normalizeStatus(status?: string): TeacherStatusFilter {
  if (validStatusFilters.includes(status as TeacherStatusFilter)) {
    return status as TeacherStatusFilter;
  }

  return "all";
}

interface AdminTeachersPageProps {
  searchParams?: Promise<{
    status?: string;
    q?: string;
  }>;
}

export default async function AdminTeachersPage({
  searchParams,
}: AdminTeachersPageProps) {
  const session = await getActiveUser();
  if (!session) redirect("/login");
  if (!isProfileActive(session.profile)) redirect("/pending-approval");
  if (session.profile.role !== "admin") redirect("/unauthorized");

  const params = searchParams ? await searchParams : {};
  const activeStatus = normalizeStatus(params.status);
  const query = (params.q || "").trim();
  const directory = await getTeacherDirectory({
    status: activeStatus,
    q: query,
  });
  const invites = await listTeacherInvites();

  return (
    <DashboardLayout role="admin" userName={session.profile.full_name}>
      <div className="mb-6 flex flex-col gap-2">
        <p className="text-xs font-semibold uppercase tracking-wider text-[var(--color-primary-light)]">
          Approval Guru
        </p>
        <h1 className="text-2xl font-bold">Kelola Registrasi Guru</h1>
        <p className="max-w-3xl text-sm leading-6 text-[var(--color-text-muted)]">
          Undang guru lewat link, atau kelola akun guru yang sudah ada. Guru
          non-active tidak bisa membuka dashboard operasional.
        </p>
      </div>

      <InviteManager initial={invites} />

      <TeacherApprovalTable
        directory={directory}
        activeStatus={activeStatus}
        query={query}
      />
    </DashboardLayout>
  );
}
