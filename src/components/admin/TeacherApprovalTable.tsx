import Link from "next/link";
import Badge from "@/components/ui/badge";
import Button from "@/components/ui/button";
import EmptyState from "@/components/ui/empty-state";
import { Card, StatCard } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableRow,
} from "@/components/ui/table";
import {
  updateTeacherStatus,
  type TeacherDirectory,
  type TeacherListItem,
  type TeacherStatusFilter,
} from "@/app/actions/teachers";
import { formatDateTime } from "@/lib/utils";
import DeleteTeacherButton from "@/components/admin/DeleteTeacherButton";
import type { ProfileStatus } from "@/types";

interface TeacherApprovalTableProps {
  directory: TeacherDirectory;
  activeStatus: TeacherStatusFilter;
  query: string;
}

const statusTabs: Array<{ key: TeacherStatusFilter; label: string }> = [
  { key: "all", label: "Semua" },
  { key: "pending", label: "Pending" },
  { key: "active", label: "Aktif" },
  { key: "rejected", label: "Ditolak" },
  { key: "suspended", label: "Suspend" },
];

const statusMeta: Record<
  ProfileStatus,
  { label: string; variant: "success" | "warning" | "danger" | "neutral" }
> = {
  pending: { label: "Menunggu", variant: "warning" },
  active: { label: "Aktif", variant: "success" },
  rejected: { label: "Ditolak", variant: "danger" },
  suspended: { label: "Suspend", variant: "neutral" },
};

function statusHref(status: TeacherStatusFilter, query: string) {
  const params = new URLSearchParams();
  if (status !== "all") params.set("status", status);
  if (query) params.set("q", query);
  const qs = params.toString();
  return qs ? `/admin/teachers?${qs}` : "/admin/teachers";
}

function TeacherActions({ teacher }: { teacher: TeacherListItem }) {
  return (
    <>
      {teacher.status === "pending" && (
        <>
          <TeacherActionForm teacherId={teacher.id} action="approve" label="Approve" />
          <TeacherActionForm teacherId={teacher.id} action="reject" label="Reject" variant="danger" />
        </>
      )}
      {teacher.status === "active" && (
        <TeacherActionForm teacherId={teacher.id} action="suspend" label="Suspend" variant="secondary" />
      )}
      {(teacher.status === "rejected" || teacher.status === "suspended") && (
        <TeacherActionForm teacherId={teacher.id} action="reactivate" label="Aktifkan" />
      )}
      <DeleteTeacherButton teacherId={teacher.id} teacherName={teacher.full_name} />
    </>
  );
}

function TeacherActionForm({
  teacherId,
  action,
  label,
  variant = "primary",
}: {
  teacherId: string;
  action: "approve" | "reject" | "suspend" | "reactivate";
  label: string;
  variant?: "primary" | "secondary" | "danger";
}) {
  return (
    <form action={updateTeacherStatus}>
      <input type="hidden" name="teacher_id" value={teacherId} />
      <input type="hidden" name="action" value={action} />
      <Button type="submit" size="sm" variant={variant}>
        {label}
      </Button>
    </form>
  );
}

export default function TeacherApprovalTable({
  directory,
  activeStatus,
  query,
}: TeacherApprovalTableProps) {
  return (
    <div className="space-y-6">
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
        <StatCard label="Total Guru" value={directory.stats.total} />
        <StatCard label="Pending" value={directory.stats.pending} trend={directory.stats.pending > 0 ? "up" : "neutral"} />
        <StatCard label="Aktif" value={directory.stats.active} trend="neutral" />
        <StatCard label="Ditolak" value={directory.stats.rejected} trend="down" />
        <StatCard label="Suspend" value={directory.stats.suspended} trend="neutral" />
      </div>

      <Card className="space-y-4">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex flex-wrap gap-2">
            {statusTabs.map((tab) => (
              <Link
                key={tab.key}
                href={statusHref(tab.key, query)}
                className={`rounded-lg border px-3 py-2 text-sm font-semibold transition-colors ${
                  activeStatus === tab.key
                    ? "border-[var(--color-primary)] bg-[var(--color-primary)] text-white"
                    : "border-[var(--color-border)] bg-[var(--color-surface)] text-[var(--color-text-muted)] hover:border-[var(--color-primary-light)] hover:text-[var(--color-text)]"
                }`}
              >
                {tab.label}
              </Link>
            ))}
          </div>

          <form action="/admin/teachers" className="flex w-full gap-2 lg:w-auto">
            {activeStatus !== "all" && (
              <input type="hidden" name="status" value={activeStatus} />
            )}
            <input
              type="search"
              name="q"
              defaultValue={query}
              placeholder="Cari nama, instansi, mapel..."
              className="min-w-0 flex-1 rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-2 text-sm text-[var(--color-text)] outline-none placeholder:text-[var(--color-text-muted)]/60 focus:border-[var(--color-primary-light)] focus:ring-1 focus:ring-[var(--color-primary-light)] lg:w-80"
            />
            <Button type="submit" variant="secondary">
              Cari
            </Button>
          </form>
        </div>
      </Card>

      {directory.teachers.length === 0 ? (
        <Card>
          <EmptyState
            title="Tidak ada guru pada filter ini"
            description="Coba ubah status atau kata kunci pencarian."
          />
        </Card>
      ) : (
        <Table>
          <TableHead>
            <TableCell header>Guru</TableCell>
            <TableCell header>Instansi</TableCell>
            <TableCell header>Status</TableCell>
            <TableCell header>Diajukan</TableCell>
            <TableCell header className="text-right">Aksi</TableCell>
          </TableHead>
          <TableBody>
            {directory.teachers.map((teacher) => {
              const meta = statusMeta[teacher.status];

              return (
                <TableRow key={teacher.id}>
                  <TableCell>
                    <div className="min-w-56">
                      <p className="font-bold text-[var(--color-text)]">
                        {teacher.full_name}
                      </p>
                      <p className="mt-1 text-xs text-[var(--color-text-muted)]">
                        {teacher.email ?? "-"}
                      </p>
                      <p className="mt-1 text-xs text-[var(--color-text-muted)]">
                        {teacher.phone ?? "No kontak belum tersedia"}
                      </p>
                    </div>
                  </TableCell>
                  <TableCell>
                    <div className="min-w-52">
                      <p className="font-medium">
                        {teacher.institution_name ?? teacher.institution ?? "-"}
                      </p>
                      <p className="mt-1 text-xs text-[var(--color-text-muted)]">
                        {teacher.subject ?? "-"}
                      </p>
                    </div>
                  </TableCell>
                  <TableCell>
                    <Badge variant={meta.variant} dot>
                      {meta.label}
                    </Badge>
                  </TableCell>
                  <TableCell className="text-[var(--color-text-muted)]">
                    {formatDateTime(teacher.created_at)}
                  </TableCell>
                  <TableCell>
                    <div className="flex justify-end gap-2">
                      <TeacherActions teacher={teacher} />
                    </div>
                  </TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      )}
    </div>
  );
}
