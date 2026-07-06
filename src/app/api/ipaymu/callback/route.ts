// Webhook iPaymu (notifyUrl). Route handler MANDIRI — hanya impor modul lib biasa
// (jangan impor file "use server" → "Failed to collect page data").
//
// KEAMANAN: JANGAN pernah aktifkan paket dari body callback mentah. Sumber kebenaran
// = re-query POST /transaction (bertanda tangan API_KEY, tak bisa dipalsukan) memakai
// TRANSACTION ID YANG KAMI SIMPAN SENDIRI (payment_ref) — bukan trx_id dari body, yang
// sepenuhnya dikendalikan pengirim request (endpoint ini publik, tanpa auth). Body hanya
// dipakai untuk menemukan baris (reference_id) dan sebagai cek silang (harus cocok
// persis dengan payment_ref); tak pernah untuk memilih transaksi mana yang di-query.
// Callback juga hanya boleh mengaktifkan baris berprovider iPaymu yang MASIH 'pending'
// (bukan approved/canceled/expired/rejected) — mencegah "ghost activation" dari invoice
// yang sudah disupersede, dan mencegah baris manual (non-gateway) diaktifkan lewat sini.
// Selalu balas HTTP 200 cepat (iPaymu retry bila non-200); balas non-200 untuk memicu
// retry saat invoice belum sepenuhnya tersimpan (jendela race yang sangat singkat).

import { createServiceClient } from "@/lib/supabase/server";
import { getTransaction, verifyCallbackSignature } from "@/lib/ipaymu";
import { activateSubscriptionRequest } from "@/lib/services/subscription-activate";

export const dynamic = "force-dynamic";

const OK = () => new Response("OK", { status: 200 });
const RETRY = () => new Response("retry-later", { status: 202 });

export async function POST(request: Request): Promise<Response> {
  let raw = "";
  try {
    raw = await request.text();
  } catch {
    return OK();
  }

  // Parse form-urlencoded (default) atau JSON.
  const ct = request.headers.get("content-type") || "";
  let get: (k: string) => string | null;
  if (ct.includes("application/json")) {
    try {
      const j = JSON.parse(raw) as Record<string, unknown>;
      get = (k) => (j[k] != null ? String(j[k]) : null);
    } catch {
      return OK();
    }
  } else {
    const p = new URLSearchParams(raw);
    get = (k) => p.get(k);
  }

  const referenceId = get("reference_id");
  const bodyTrxId = get("trx_id") || get("sid");
  if (!referenceId || !bodyTrxId) return OK();

  // Best-effort: verifikasi signature callback (HMAC-SHA256 dgn VA). Tidak memblokir
  // (kebenaran final = getTransaction + pengikatan payment_ref di bawah), hanya dicatat.
  const sigOk = verifyCallbackSignature(raw, request.headers.get("x-signature"));

  try {
    const svc = createServiceClient();
    const { data: reqRow } = await svc
      .from("subscription_requests")
      .select("id, institution_id, status, amount, duration_months, plan, method, payment_ref, payment_provider")
      .eq("id", referenceId)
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
    if (!req) return OK(); // reference tak dikenal → abaikan

    // Hanya invoice gateway iPaymu yang boleh diaktifkan lewat endpoint publik ini.
    // Request manual/WhatsApp tidak pernah punya payment_provider='ipaymu', jadi tak
    // bisa disalahgunakan via callback ini (mis. paket custom bernilai 0).
    if (req.payment_provider !== "ipaymu") return OK();
    // Status selain 'pending' final (approved/canceled/expired/rejected) — jangan
    // pernah aktifkan dari sana. Klaim atomik di activateSubscriptionRequest sudah
    // menegakkan ini juga, tapi cek dini di sini menghindari getTransaction sia-sia.
    if (req.status !== "pending") return OK();
    // payment_ref belum tersimpan (jendela singkat antara sukses createDirectPayment
    // dan penulisan payment_ref ke DB) → balas non-200 agar iPaymu retry sebentar lagi.
    if (!req.payment_ref) return RETRY();
    // Cek silang: trx_id dari body HARUS cocok dengan transaksi milik invoice ini.
    // Bila tidak cocok, abaikan (mungkin percobaan forge, atau callback transaksi lain).
    if (bodyTrxId !== req.payment_ref) {
      console.error("iPaymu callback: trx_id body tak cocok dengan payment_ref", { referenceId, sigOk });
      return OK();
    }

    // Sumber kebenaran: query transaksi milik invoice ini SENDIRI (payment_ref),
    // bukan trx_id dari body — walau di atas sudah dicek sama, kami tetap query
    // memakai payment_ref agar source-of-truth selalu berasal dari data server.
    const trx = await getTransaction(req.payment_ref);
    if (!trx.ok) {
      console.error("iPaymu callback: gagal getTransaction", { referenceId, sigOk });
      return OK(); // jangan aktifkan; iPaymu akan retry
    }

    if (trx.data.paid) {
      // Validasi nominal & reference WAJIB cocok — tanpa bypass untuk amount<=0 maupun
      // reference kosong (baris gateway selalu amount>0 & referenceId=req.id).
      const expected = Number(req.amount) || 0;
      const amountOk = expected > 0 && Math.abs(trx.data.amount - expected) <= 1;
      const refOk = trx.data.referenceId === req.id;
      if (amountOk && refOk) {
        const res = await activateSubscriptionRequest(svc, req, {
          amount: expected,
          method: req.method || "ipaymu",
          actorUserId: null,
          auto: true,
        });
        if (res.error) console.error("iPaymu callback: aktivasi gagal", { referenceId, error: res.error });
      } else {
        console.error("iPaymu callback: amount/reference tak cocok", { referenceId, expected, got: trx.data.amount, refOk });
      }
    } else if (trx.data.status === -2 || trx.data.status === 5 || trx.data.status === 2) {
      // Kedaluwarsa / gagal / batal → tandai expired agar invoice tak menyangkut.
      await svc.from("subscription_requests").update({ status: "expired" }).eq("id", req.id).eq("status", "pending");
    }
  } catch (e) {
    console.error("iPaymu callback error:", e);
  }

  return OK();
}
