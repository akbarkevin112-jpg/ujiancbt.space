// Email pendampingan untuk pemilik tenant (admin sekolah / guru mandiri).
//
// - Otomatis: pembelian PERTAMA sebuah tenant (tidak ada permintaan langganan
//   'approved' lain & tidak ada catatan billing lain) → pelanggan lama yang
//   memperpanjang tidak dikirimi. Dipanggil dari activateSubscriptionRequest,
//   dijalankan lewat `after()` agar tidak menahan respons webhook/aksi.
// - Manual: super admin bisa mengirim ulang per sekolah (lihat actions/platform.ts).
// - FAIL-OPEN: semua kegagalan hanya dicatat/dilaporkan, tidak dilempar.

import { after } from "next/server";
import type { createServiceClient } from "@/lib/supabase/server";
import { sendMail } from "@/lib/email/mailer";
import { buildPendampinganEmail } from "@/lib/email/pendampingan";

type Svc = ReturnType<typeof createServiceClient>;

export interface PendampinganTarget {
  namaInstitusi: string;
  planLabel: string;
  berlakuHingga: Date;
  owners: { id: string; full_name?: string | null }[];
}

export interface FirstPurchaseArgs extends PendampinganTarget {
  requestId: string;
  institutionId: string;
}

export interface SendPendampinganResult {
  sentTo: string[];
  failed: { email: string; error: string }[];
  /** true bila SMTP belum dikonfigurasi (SMTP_PASSWORD kosong). */
  notConfigured?: boolean;
}

/** Kirim email pendampingan ke semua pemilik tenant. */
export async function sendPendampinganEmails(svc: Svc, target: PendampinganTarget): Promise<SendPendampinganResult> {
  const result: SendPendampinganResult = { sentTo: [], failed: [] };
  // Tenant guru mandiri bernama "Guru — <nama>" → tampilkan nama orangnya saja.
  const namaSekolah = target.namaInstitusi.replace(/^Guru\s*[—-]\s*/, "").trim() || target.namaInstitusi;

  for (const owner of target.owners) {
    const { data } = await svc.auth.admin.getUserById(owner.id);
    const email = data.user?.email;
    if (!email) continue;
    const mail = buildPendampinganEmail({
      namaPenerima: owner.full_name ?? null,
      namaSekolah,
      planLabel: target.planLabel,
      berlakuHingga: target.berlakuHingga,
    });
    const res = await sendMail({ to: email, ...mail });
    if (res.ok) result.sentTo.push(email);
    else if (res.skipped) {
      result.notConfigured = true;
      break;
    } else result.failed.push({ email, error: res.error ?? "gagal" });
  }
  return result;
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
    const res = await sendPendampinganEmails(svc, args);
    if (res.sentTo.length > 0) console.info("[first-purchase] email pendampingan terkirim:", args.institutionId);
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
