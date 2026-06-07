import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { getActiveUser } from "@/lib/auth";
import { isSuperAdmin } from "@/lib/super-admin";
import { Card } from "@/components/ui/card";
import AuditExplorer from "@/components/superadmin/AuditExplorer";

export const metadata: Metadata = { title: "Audit Log — Super Admin" };

export default async function SuperAdminAuditPage() {
  const session = await getActiveUser();
  if (!session) redirect("/login");
  if (!isSuperAdmin(session)) redirect("/unauthorized");

  return (
    <div className="min-h-screen surface-mesh">
      <main className="mx-auto max-w-5xl px-4 py-8 lg:px-8">
        <div className="mb-6">
          <Link href="/super-admin" className="text-sm font-semibold text-[var(--color-accent-fg)] hover:underline">
            ← Kembali ke konsol
          </Link>
          <h1 className="mt-2 text-2xl font-bold">Audit Log Platform</h1>
          <p className="mt-1 text-sm text-[var(--color-text-muted)]">
            Riwayat lengkap tindakan super admin & sistem. Filter per jenis/tanggal, lalu ekspor bila perlu.
          </p>
        </div>
        <Card>
          <AuditExplorer />
        </Card>
      </main>
    </div>
  );
}
