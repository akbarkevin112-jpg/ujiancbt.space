// Email sambutan pembelian PERTAMA sebuah tenant: ajak menghubungi tim
// pendampingan. Dipanggil dari activateSubscriptionRequest setelah paket aktif.
//
// - Hanya pembelian pertama (tidak ada permintaan langganan 'approved' lain &
//   tidak ada catatan billing lain) → pelanggan lama yang memperpanjang tidak dikirimi.
// - Dijalankan lewat `after()` agar tidak menahan respons webhook/aksi; di luar
//   konteks request (mis. skrip) jatuh ke eksekusi langsung.
// - FAIL-OPEN: semua kegagalan hanya dicatat.

import { after } from "next/server";
import type { createServiceClient } from "@/lib/supabase/server";
import { sendMail } from "@/lib/email/mailer";
import { buildPendampinganEmail } from "@/lib/email/pendampingan";

type Svc = ReturnType<typeof createServiceClient>;

export interface FirstPurchaseArgs {
  requestId: string;
  institutionId: string;
  namaInstitusi: string;
  planLabel: string;
  berlakuHingga: Date;
  owners: { id: string; full_name?: string | null }[];
}

async function isFirstPurchase(svc: Svc, args: FirstPurchaseArgs): Promise<boolean> {
  const { count: prevApproved, error: reqErr } = await svc
    .from("subscription_requests")
    .select("id", { count: "exact", head: true })
    .eq("institution_id", args.institutionId)
    .eq("status", "approved")
    .neq("id", args.requestId);
  if (reqErr || (prevApproved ?? 0) > 0) return false;

  const { count: billingCount, error: billErr } = await svc
    .from("billing_records")
    .select("id", { count: "exact", head: true })
    .eq("institution_id", args.institutionId);
  // Baris billing pembelian ini sendiri (bila tercatat) = 1.
  if (!billErr && (billingCount ?? 0) > 1) return false;
  return true;
}

async function sendFirstPurchaseEmail(svc: Svc, args: FirstPurchaseArgs): Promise<void> {
  try {
    if (args.owners.length === 0) return;
    if (!(await isFirstPurchase(svc, args))) return;

    // Tenant guru mandiri bernama "Guru — <nama>" → tampilkan nama orangnya saja.
    const namaSekolah = args.namaInstitusi.replace(/^Guru\s*[—-]\s*/, "").trim() || args.namaInstitusi;

    for (const owner of args.owners) {
      const { data } = await svc.auth.admin.getUserById(owner.id);
      const email = data.user?.email;
      if (!email) continue;
      const mail = buildPendampinganEmail({
        namaPenerima: owner.full_name ?? null,
        namaSekolah,
        planLabel: args.planLabel,
        berlakuHingga: args.berlakuHingga,
      });
      const res = await sendMail({ to: email, ...mail });
      if (res.ok) console.info("[first-purchase] email pendampingan terkirim:", args.institutionId);
    }
  } catch (err) {
    console.error("[first-purchase] gagal memproses email pendampingan:", err);
  }
}

export function scheduleFirstPurchaseEmail(svc: Svc, args: FirstPurchaseArgs): Promise<void> {
  const job = () => sendFirstPurchaseEmail(svc, args);
  try {
    after(job);
    return Promise.resolve();
  } catch {
    // Di luar konteks request Next (after tidak tersedia) → jalankan langsung.
    return job();
  }
}
