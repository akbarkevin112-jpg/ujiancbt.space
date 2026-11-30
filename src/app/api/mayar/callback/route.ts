// Webhook Mayar.id (notifyUrl terdaftar di dashboard, format: .../callback?token=SECRET).
// Route handler MANDIRI -- hanya impor modul lib biasa (jangan impor file "use server").
//
// KEAMANAN: Mayar TIDAK menandatangani body webhook (beda dari iPaymu) -- satu-satunya
// mekanisme verifikasi adalah token di query-param. Karena body sepenuhnya tak
// bertanda tangan, callback ini TIDAK PERNAH mempercayai data.status dari body mentah
// untuk aktivasi. Body hanya dipakai untuk menemukan baris (payment_ref); sumber
// kebenaran final selalu GET /invoice/{id} pakai payment_ref MILIK SERVER (bukan id
// dari body), memakai API key -- tak bisa dipalsukan penyerang. Hanya baris berstatus
// 'pending' & payment_provider='mayar' yang bisa diaktifkan dari sini.

import { createServiceClient } from "@/lib/supabase/server";
import { getInvoiceDetail, verifyWebhookToken } from "@/lib/mayar";
import { activateSubscriptionRequest } from "@/lib/services/subscription-activate";

export const dynamic = "force-dynamic";

const OK = () => new Response("OK", { status: 200 });

export async function POST(request: Request): Promise<Response> {
  const url = new URL(request.url);
  if (!verifyWebhookToken(url.searchParams.get("token"))) return OK();

  let body: { event?: string; data?: Record<string, unknown> } | null = null;
  try {
    body = await request.json();
  } catch {
    return OK();
  }
  if (!body || body.event !== "payment.received" || !body.data) return OK();

  // Di payload webhook Mayar, ID INVOICE ada di `data.productId` (terbukti empiris di
  // integrasi ICALAN, Jul 2026); `data.id`/`data.transactionId` adalah ID TRANSAKSI.
  // Semua diterima sebagai kandidat pencarian, tapi HANYA dipakai untuk menemukan baris
  // kita; nilai yang dipakai re-query tetap payment_ref tersimpan, bukan input body ini.
  const str = (v: unknown) => (typeof v === "string" && v ? v : null);
  const candidates = [body.data.productId, body.data.paymentLinkId, body.data.id, body.data.transactionId]
    .map(str)
    .filter((v): v is string => !!v);
  if (candidates.length === 0) return OK();

  try {
    const svc = createServiceClient();
    const { data: reqRow } = await svc
      .from("subscription_requests")
      .select("id, institution_id, status, amount, duration_months, plan, method, payment_ref, payment_provider")
      .in("payment_ref", candidates)
      .eq("payment_provider", "mayar")
      .maybeSingle();
    const req = reqRow as
      | {
          id: string;
          institution_id: string;
          status: string;
          amount: number | string | null;
          duration_months: number | string | null;
          plan: string;
          method: string | null;
          payment_ref: string | null;
          payment_provider: string | null;
        }
      | null;
    if (!req || !req.payment_ref) return OK(); // reference tak dikenal -> abaikan
    if (req.status !== "pending") return OK(); // hanya baris pending yang boleh diaktifkan

    // Sumber kebenaran: re-query pakai payment_ref MILIK SERVER (bukan id dari body).
    const detail = await getInvoiceDetail(req.payment_ref);
    if (!detail.ok) {
      console.error("Mayar callback: gagal getInvoiceDetail", { requestId: req.id });
      return OK(); // jangan aktifkan; Mayar (atau polling) bisa coba lagi nanti
    }

    if (detail.data.paid) {
      // Validasi nominal WAJIB cocok -- tanpa bypass untuk amount<=0.
      const expected = Number(req.amount) || 0;
      const amountOk = expected > 0 && Math.abs(detail.data.amount - expected) <= 1;
      if (amountOk) {
        const res = await activateSubscriptionRequest(svc, req, {
          amount: expected,
          method: "mayar",
          actorUserId: null,
          auto: true,
        });
        if (res.error) console.error("Mayar callback: aktivasi gagal", { requestId: req.id, error: res.error });
      } else {
        console.error("Mayar callback: amount tak cocok", { requestId: req.id, expected, got: detail.data.amount });
      }
    }
  } catch (e) {
    console.error("Mayar callback error:", e);
  }

  return OK();
}
