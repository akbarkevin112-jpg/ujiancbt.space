import Link from "next/link";
import clsx from "clsx";
import Badge from "@/components/ui/badge";
import EmptyState from "@/components/ui/empty-state";
import { Card } from "@/components/ui/card";
import Icon from "@/components/ui/icon";
import TeacherRowMenu from "@/components/admin/TeacherRowMenu";
import TeacherStatusButton from "@/components/admin/TeacherStatusButton";
import {
  type TeacherDirectory,
  type TeacherListItem,
  type TeacherStatusFilter,
} from "@/app/actions/teachers";
import type { ProfileStatus } from "@/types";

interface TeacherApprovalTableProps {
  directory: TeacherDirectory;
  activeStatus: TeacherStatusFilter;
  query: string;
}

const statusMeta: Record<ProfileStatus, { label: string; variant: "success" | "warning" | "neutral" }> = {
  pending: { label: "Menunggu", variant: "warning" },
  active: { label: "Aktif", variant: "success" },
  rejected: { label: "Ditolak", variant: "neutral" },
  suspended: { label: "Suspend", variant: "neutral" },
};

const dateFmt = new Intl.DateTimeFormat("id-ID", { timeZone: "Asia/Jakarta", day: "numeric", month: "short", year: "numeric" });
const shortDateFmt = new Intl.DateTimeFormat("id-ID", { timeZone: "Asia/Jakarta", day: "numeric", month: "short" });

function statusHref(status: TeacherStatusFilter, query: string) {
  const params = new URLSearchParams();
  if (status !== "all") params.set("status", status);
  if (query) params.set("q", query);
  const qs = params.toString();
  return qs ? `/admin/teachers?${qs}` : "/admin/teachers";
}

/** Nomor lokal (08…, +62…, 62…) → tautan wa.me. Null bila bukan nomor. */
function waHref(phone: string | null) {
  if (!phone) return null;
  let digits = phone.replace(/\D/g, "");
  if (digits.startsWith("0")) digits = `62${digits.slice(1)}`;
  else if (digits.startsWith("8")) digits = `62${digits}`;
  return digits.length >= 9 ? `https://wa.me/${digits}` : null;
}

function StatusForm({
  teacherId,
  action,
  children,
  variant,
  icon,
}: {
  teacherId: string;
  action: "approve" | "reject" | "reactivate";
  children: React.ReactNode;
  variant?: "success" | "dangerSoft";
  icon?: React.ReactNode;
}) {
  return (
    <TeacherStatusButton teacherId={teacherId} action={action} variant={variant ?? (action === "reject" ? "dangerSoft" : "success")} icon={icon}>
      {children}
    </TeacherStatusButton>
  );
}

function Contact({ teacher }: { teacher: TeacherListItem }) {
  const wa = waHref(teacher.phone);
  return (
    <span className="block truncate text-sm text-[var(--color-text-muted)]">
      {teacher.email ?? "Email tidak tersedia"}
      {" · "}
      {wa ? (
        <a href={wa} target="_blank" rel="noopener noreferrer" className="text-[var(--color-primary-light)] hover:underline">
          WhatsApp
        </a>
      ) : (
        "belum isi nomor"
      )}
    </span>
  );
}

/** Antrean persetujuan: tugas paling sering di halaman ini, jadi paling atas dan diselesaikan di tempat. */
export function PendingQueue({ teachers, quotaNote }: { teachers: TeacherListItem[]; quotaNote?: string | null }) {
  return (
    <Card padding="none" className="overflow-hidden border-[var(--color-danger)]/30 border-l-[3px] border-l-[var(--color-danger)]">
      <div className="px-5 pb-2 pt-4">
        <h2 className="text-lg font-semibold">Menunggu persetujuan</h2>
        <p className="mt-0.5 text-sm text-[var(--color-text-muted)]">
          Mereka belum bisa membuka dashboard sampai Anda setujui.
        </p>
        {quotaNote && (
          <p className="mt-2 text-sm text-[var(--color-danger-fg)]">
            {quotaNote}{" "}
            <Link href="/admin/langganan" className="font-medium underline-offset-2 hover:underline">
              Lihat paket
            </Link>
          </p>
        )}
      </div>
      <ul>
        {teachers.map((teacher) => (
          <li
            key={teacher.id}
            className="flex flex-wrap items-center gap-x-5 gap-y-2.5 border-t border-[var(--color-border)] px-5 py-3.5"
          >
            <div className="min-w-0 flex-[2_1_260px]">
              <span className="block font-medium">{teacher.full_name || "Tanpa nama"}</span>
              <Contact teacher={teacher} />
            </div>
            <div className="min-w-0 flex-[1_1_200px]">
              <span className="block truncate">{teacher.institution_name ?? teacher.institution ?? "—"}</span>
              <span className="block truncate text-sm text-[var(--color-text-muted)]">
                {[teacher.subject, teacher.created_at ? `daftar ${shortDateFmt.format(new Date(teacher.created_at))}` : null]
                  .filter(Boolean)
                  .join(" · ")}
              </span>
            </div>
            <div className="inline-flex gap-2">
              <StatusForm teacherId={teacher.id} action="approve" icon={<Icon name="check" size={15} />}>
                Setujui
              </StatusForm>
              <StatusForm teacherId={teacher.id} action="reject">
                Tolak
              </StatusForm>
            </div>
          </li>
        ))}
      </ul>
    </Card>
  );
}

export default function TeacherApprovalTable({ directory, activeStatus, query }: TeacherApprovalTableProps) {
  const tiles: Array<{ key: TeacherStatusFilter; label: string; value: number; alert?: boolean }> = [
    { key: "all", label: "Semua", value: directory.stats.total },
    { key: "active", label: "Aktif", value: directory.stats.active },
    { key: "pending", label: "Menunggu", value: directory.stats.pending, alert: directory.stats.pending > 0 },
    { key: "suspended", label: "Suspend", value: directory.stats.suspended },
    { key: "rejected", label: "Ditolak", value: directory.stats.rejected },
  ];

  return (
    <Card padding="none" className="overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-4">
          <h2 className="text-lg font-semibold">Semua guru</h2>
          <form action="/admin/teachers" role="search" className="flex w-full gap-2 sm:w-auto">
            {activeStatus !== "all" && <input type="hidden" name="status" value={activeStatus} />}
            <label className="relative min-w-0 flex-1 sm:w-72 sm:flex-none">
              <span className="sr-only">Cari guru</span>
              <Icon
                name="search"
                size={16}
                className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[var(--color-text-muted)]"
              />
              <input
                type="search"
                name="q"
                defaultValue={query}
                placeholder="Cari nama, instansi, mapel"
                className="focus-ring h-9 w-full rounded-[var(--radius-md)] border border-[var(--color-border-light)] bg-[var(--color-surface)] pl-9 pr-3 text-[15px] text-[var(--color-text)] placeholder:text-[var(--color-text-muted)]"
              />
            </label>
          </form>
        </div>

        <nav aria-label="Saring guru" className="grid grid-cols-3 border-y border-[var(--color-border)] sm:grid-cols-5">
          {tiles.map((tile) => {
            const active = activeStatus === tile.key;
            return (
              <Link
                key={tile.key}
                href={statusHref(tile.key, query)}
                aria-current={active ? "page" : undefined}
                className={clsx(
                  "focus-ring border-b-2 px-5 py-3 transition-colors",
                  active
                    ? "border-b-[var(--color-primary)] bg-[var(--color-surface-hover)]"
                    : "border-b-transparent hover:bg-[var(--color-surface-hover)]"
                )}
              >
                <span className="block text-sm text-[var(--color-text-muted)]">{tile.label}</span>
                <span
                  className={clsx(
                    "block text-2xl font-semibold tabular-nums",
                    tile.alert && "text-[var(--color-danger-fg)]"
                  )}
                >
                  {tile.value}
                </span>
              </Link>
            );
          })}
        </nav>

        {directory.teachers.length === 0 ? (
          <EmptyState
            title="Tidak ada guru pada saringan ini"
            description="Coba saringan lain atau ubah kata kunci pencarian."
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[760px] text-left text-[15px]">
              <thead>
                <tr className="text-[13px] text-[var(--color-text-muted)]">
                  <th scope="col" className="border-b border-[var(--color-border)] py-2.5 pl-5 pr-3 font-semibold">Guru</th>
                  <th scope="col" className="border-b border-[var(--color-border)] px-3 py-2.5 font-semibold">Instansi & mapel</th>
                  <th scope="col" className="border-b border-[var(--color-border)] px-3 py-2.5 font-semibold">Status</th>
                  <th scope="col" className="border-b border-[var(--color-border)] px-3 py-2.5 font-semibold">Bergabung</th>
                  <th scope="col" className="border-b border-[var(--color-border)] py-2.5 pl-3 pr-5 text-right font-semibold">
                    <span className="sr-only">Tindakan</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {directory.teachers.map((teacher) => {
                  const meta = statusMeta[teacher.status];
                  return (
                    <tr key={teacher.id} className="border-b border-[var(--color-border)] last:border-0">
                      <th scope="row" className="max-w-[18rem] py-3 pl-5 pr-3 font-normal">
                        <span className="block truncate font-medium">{teacher.full_name || "Tanpa nama"}</span>
                        <Contact teacher={teacher} />
                      </th>
                      <td className="max-w-[14rem] px-3 py-3">
                        <span className="block truncate">{teacher.institution_name ?? teacher.institution ?? "—"}</span>
                        <span className="block truncate text-sm text-[var(--color-text-muted)]">{teacher.subject ?? "—"}</span>
                      </td>
                      <td className="px-3 py-3">
                        <Badge variant={meta.variant}>{meta.label}</Badge>
                      </td>
                      <td className="whitespace-nowrap px-3 py-3 text-[var(--color-text-muted)]">
                        {teacher.created_at ? dateFmt.format(new Date(teacher.created_at)) : "—"}
                      </td>
                      <td className="py-3 pl-3 pr-5">
                        <div className="flex items-center justify-end gap-2">
                          {teacher.status === "pending" && (
                            <StatusForm teacherId={teacher.id} action="approve" icon={<Icon name="check" size={15} />}>
                              Setujui
                            </StatusForm>
                          )}
                          {(teacher.status === "suspended" || teacher.status === "rejected") && (
                            <StatusForm teacherId={teacher.id} action="reactivate">
                              Aktifkan
                            </StatusForm>
                          )}
                          <TeacherRowMenu
                            teacherId={teacher.id}
                            teacherName={teacher.full_name || "Tanpa nama"}
                            status={teacher.status}
                          />
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
    </Card>
  );
}
