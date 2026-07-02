// Webhook iPaymu (notifyUrl). Route handler MANDIRI — hanya impor modul lib biasa
// (jangan impor file "use server" → "Failed to collect page data").
//
// KEAMANAN: JANGAN pernah aktifkan paket dari body callback mentah. Sumber kebenaran
// = re-query POST /transaction (bertanda tangan API_KEY, tak bisa dipalsukan). Callback
// hanya memicu pengecekan. Selalu balas HTTP 200 cepat (iPaymu retry bila non-200).

import { createServiceClient } from "@/lib/supabase/server";
import { getTransaction, verifyCallbackSignature } from "@/lib/ipaymu";
import { activateSubscriptionRequest } from "@/lib/services/subscription-activate";

export const dynamic = "force-dynamic";

const OK = () => new Response("OK", { status: 200 });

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
  const trxId = get("trx_id") || get("sid");
  if (!referenceId || !trxId) return OK();

  // Best-effort: verifikasi signature callback (HMAC-SHA256 dgn VA). Tidak memblokir
  // (kebenaran final dari getTransaction), hanya dicatat bila tak cocok.
  const sigOk = verifyCallbackSignature(raw, request.headers.get("x-signature"));

  try {
    const svc = createServiceClient();
    const { data: reqRow } = await svc
      .from("subscription_requests")
      .select("id, institution_id, status, amount, duration_months, plan, method, payment_ref")
      .eq("id", referenceId)
      .maybeSingle();
    const req = reqRow as
      | { id: string; institution_id: string; status: string; amount: number | string | null; duration_months: number | string | null; plan: string; method: string | null; payment_ref: string | null }
      | null;
    if (!req) return OK(); // reference tak dikenal → abaikan
    if (req.status === "approved") return OK(); // idempoten: sudah diaktifkan

    // Sumber kebenaran: tanya langsung ke iPaymu.
    const trx = await getTransaction(trxId);
    if (!trx.ok) {
      console.error("iPaymu callback: gagal getTransaction", { referenceId, trxId, sigOk });
      return OK(); // jangan aktifkan; iPaymu akan retry
    }

    if (trx.data.paid) {
      // Validasi nominal & reference cocok sebelum aktivasi.
      const expected = Number(req.amount) || 0;
      const amountOk = expected <= 0 || Math.abs(trx.data.amount - expected) <= 1;
      const refOk = !trx.data.referenceId || trx.data.referenceId === req.id;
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
    } else if (req.status === "pending" && (trx.data.status === -2 || trx.data.status === 5 || trx.data.status === 2)) {
      // Kedaluwarsa / gagal / batal → tandai expired agar invoice tak menyangkut.
      await svc.from("subscription_requests").update({ status: "expired" }).eq("id", req.id).eq("status", "pending");
    }
  } catch (e) {
    console.error("iPaymu callback error:", e);
  }

  return OK();
}
