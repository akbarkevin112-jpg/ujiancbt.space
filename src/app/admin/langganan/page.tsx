import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getActiveUser, isProfileActive } from "@/lib/auth";
import { getSubscriptionContext } from "@/app/actions/subscription";
import DashboardLayout from "@/components/layout/dashboard-layout";
import PageHeader from "@/components/ui/page-header";
import ErrorState from "@/components/ui/error-state";
import Icon from "@/components/ui/icon";
import { buildWaLink } from "@/lib/whatsapp";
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
      <div className="space-y-5">
        <PageHeader
          title="Langganan"
          description="Paket aktif, perpanjangan, dan riwayat pembayaran."
          actions={
            data ? (
              <a
                href={buildWaLink(data.payment.whatsappNumber, `Halo, saya dari ${data.institutionName} ingin bertanya soal langganan Ujian CBT.`)}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex h-9 items-center gap-2 rounded-[var(--radius-md)] border border-[var(--color-border-light)] px-3.5 text-sm font-medium transition-colors hover:bg-[var(--color-surface-hover)]"
              >
                <Icon name="whatsapp" size={16} />
                Tanya lewat WhatsApp
              </a>
            ) : undefined
          }
        />
        {error || !data ? <ErrorState message={error ?? "Gagal memuat data langganan."} /> : <SubscriptionManager ctx={data} />}
      </div>
    </DashboardLayout>
  );
}
