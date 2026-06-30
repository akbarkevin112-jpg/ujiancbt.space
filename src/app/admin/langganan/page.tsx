import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getActiveUser, isProfileActive } from "@/lib/auth";
import { getSubscriptionContext } from "@/app/actions/subscription";
import DashboardLayout from "@/components/layout/dashboard-layout";
import PageHeader from "@/components/ui/page-header";
import ErrorState from "@/components/ui/error-state";
import SubscriptionManager from "@/components/billing/SubscriptionManager";

export const metadata: Metadata = { title: "Langganan — Ujian CBT" };

export default async function LanggananPage() {
  const session = await getActiveUser();
  if (!session) redirect("/login");
  if (!isProfileActive(session.profile)) redirect("/pending-approval");
  if (session.profile.role !== "admin" && session.profile.role !== "teacher_solo") redirect("/unauthorized");

  const { data, error } = await getSubscriptionContext();

  return (
    <DashboardLayout role="admin" isSolo={session.profile.role === "teacher_solo"} userName={session.profile.full_name}>
      <div className="space-y-6">
        <PageHeader
          eyebrow={session.profile.role === "teacher_solo" ? "Guru Mandiri" : "Sekolah"}
          title="Langganan & Pembayaran"
          description="Pilih paket, bayar manual (transfer / QRIS / e-wallet), lalu konfirmasi via WhatsApp."
          icon={
            <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20" fill="currentColor" className="h-6 w-6">
              <path d="M1 4.25C1 3.56 1.56 3 2.25 3h15.5c.69 0 1.25.56 1.25 1.25v.5H1v-.5Z" />
              <path fillRule="evenodd" d="M1 6.5v9.25C1 16.44 1.56 17 2.25 17h15.5c.69 0 1.25-.56 1.25-1.25V6.5H1Zm3 6.75A.75.75 0 0 1 4.75 12.5h3.5a.75.75 0 0 1 0 1.5h-3.5A.75.75 0 0 1 4 13.25Z" clipRule="evenodd" />
            </svg>
          }
        />
        {error || !data ? <ErrorState message={error ?? "Gagal memuat data langganan."} /> : <SubscriptionManager ctx={data} />}
      </div>
    </DashboardLayout>
  );
}
