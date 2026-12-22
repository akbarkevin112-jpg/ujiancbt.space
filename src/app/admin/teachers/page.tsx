import type { Metadata } from "next";
import { redirect } from "next/navigation";
import {
  getTeacherDirectory,
  type TeacherStatusFilter,
} from "@/app/actions/teachers";
import TeacherApprovalTable, { PendingQueue } from "@/components/admin/TeacherApprovalTable";
import TutorialLink from "@/components/tutorial/TutorialLink";
import InviteManager from "@/components/admin/InviteManager";
import DashboardLayout from "@/components/layout/dashboard-layout";
import PageHeader from "@/components/ui/page-header";
import { getActiveUser, isProfileActive } from "@/lib/auth";
import { listTeacherInvites } from "@/app/actions/invites";
import { teacherQuotaError } from "@/lib/entitlements";

export const metadata: Metadata = {
  title: "Guru — Ujian CBT",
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
  // Hanya dihitung bila ada yang menunggu: antrean menjelaskan kenapa Setujui ditolak.
  const quotaNote = directory.pending.length > 0 ? await teacherQuotaError(session.profile.institution_id) : null;

  return (
    <DashboardLayout role="admin" isSolo={false} userName={session.profile.full_name}>
      <div className="space-y-6">
        <PageHeader
          title="Guru"
          description="Setujui guru yang mendaftar, lalu undang yang lain lewat link sekolah."
          actions={<TutorialLink id="E1" label="Tonton panduan admin" />}
        />

        {directory.pending.length > 0 && <PendingQueue teachers={directory.pending} quotaNote={quotaNote} />}

        <InviteManager initial={invites} />

        <TeacherApprovalTable directory={directory} activeStatus={activeStatus} query={query} />
      </div>
    </DashboardLayout>
  );
}
