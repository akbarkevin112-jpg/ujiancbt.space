// Klien iPaymu (SERVER-ONLY). Semua signing memakai kredensial dari ENV; jangan
// pernah diekspos ke browser.
//
// Signature REQUEST (memanggil API iPaymu):
//   stringToSign = "POST:{VA}:{sha256_hex_lower(rawBody)}:{API_KEY}"
//   signature    = HMAC_SHA256(stringToSign, API_KEY)  (hex)
// Signature CALLBACK (dari iPaymu, header X-Signature) memakai secret VA — BEDA.
//
// PENTING: body yang di-hash HARUS byte-identik dgn body yang dikirim → serialize
// (JSON.stringify) SEKALI, hash string itu, dan kirim string itu juga.

import crypto from "node:crypto";

const MODE = process.env.IPAYMU_MODE === "production" ? "production" : "sandbox";
const VA = process.env.IPAYMU_VA ?? "";
const API_KEY = process.env.IPAYMU_API_KEY ?? "";
const BASE = MODE === "production" ? "https://my.ipaymu.com/api/v2" : "https://sandbox.ipaymu.com/api/v2";

/** true bila kredensial iPaymu tersedia (fitur pembayaran otomatis aktif). */
export function isIpaymuEnabled(): boolean {
  return VA.length > 0 && API_KEY.length > 0;
}

export type IpaymuMethod = "qris" | "va";

function timestamp(): string {
  const d = new Date();
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}${p(d.getHours())}${p(d.getMinutes())}${p(d.getSeconds())}`;
}

type IpaymuResult<T> = { ok: true; data: T } | { ok: false; error: string };

/**
 * Signature request iPaymu (pure, dapat diuji):
 *   signature = HMAC_SHA256("POST:{va}:{sha256_hex_lower(rawBody)}:{apiKey}", apiKey)
 */
export function signRequest(va: string, apiKey: string, rawBody: string): string {
  const bodyHash = crypto.createHash("sha256").update(rawBody).digest("hex").toLowerCase();
  const stringToSign = `POST:${va}:${bodyHash}:${apiKey}`;
  return crypto.createHmac("sha256", apiKey).update(stringToSign).digest("hex");
}

async function ipaymuRequest<T>(path: string, body: Record<string, unknown>): Promise<IpaymuResult<T>> {
  if (!isIpaymuEnabled()) return { ok: false, error: "iPaymu belum dikonfigurasi (IPAYMU_VA/IPAYMU_API_KEY)." };

  const raw = JSON.stringify(body);
  const signature = signRequest(VA, API_KEY, raw);

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 20000);
  try {
    const res = await fetch(`${BASE}${path}`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json",
        va: VA,
        signature,
        timestamp: timestamp(),
      },
      body: raw,
      signal: controller.signal,
    });
    const json = (await res.json().catch(() => null)) as { Status?: number | string; Message?: string; Data?: T } | null;
    if (!json) return { ok: false, error: `Respons iPaymu tidak valid (HTTP ${res.status}).` };
    if (String(json.Status) !== "200") return { ok: false, error: json.Message || `iPaymu menolak permintaan (${json.Status}).` };
    return { ok: true, data: json.Data as T };
  } catch {
    return { ok: false, error: "Gagal menghubungi iPaymu (timeout/jaringan)." };
  } finally {
    clearTimeout(timer);
  }
}

interface DirectData {
  TransactionId?: number | string;
  SessionId?: string;
  ReferenceId?: string;
  Via?: string;
  Channel?: string;
  PaymentNo?: string;
  // Nama field QRIS bisa berbeda antar versi — tangani beberapa kemungkinan.
  QrString?: string;
  QrImage?: string;
  Qr?: string;
  QrTemplate?: string;
  Expired?: string;
}

export interface DirectPayment {
  trxId: string;
  via: string | null;
  channel: string | null;
  paymentNo: string | null;
  qr: string | null;
  expiredAt: string | null;
}

/** Buat pembayaran Direct API (VA/QRIS ditampilkan di dalam app). */
export async function createDirectPayment(input: {
  amount: number;
  method: IpaymuMethod;
  channel?: string; // untuk VA (bca/bni/mandiri/…); QRIS diabaikan
  referenceId: string;
  notifyUrl: string;
  buyerName: string;
  buyerEmail: string;
  buyerPhone: string;
  expiredHours?: number;
}): Promise<IpaymuResult<DirectPayment>> {
  const body: Record<string, unknown> = {
    name: input.buyerName,
    email: input.buyerEmail,
    phone: input.buyerPhone,
    amount: Math.round(input.amount),
    notifyUrl: input.notifyUrl,
    referenceId: input.referenceId,
    paymentMethod: input.method,
    expired: input.expiredHours ?? 24,
    expiredType: "hours",
  };
  if (input.method === "va" && input.channel) body.paymentChannel = input.channel;

  const r = await ipaymuRequest<DirectData>("/payment/direct", body);
  if (!r.ok) return r;
  const d = r.data;
  return {
    ok: true,
    data: {
      trxId: String(d.TransactionId ?? d.SessionId ?? ""),
      via: d.Via ?? null,
      channel: d.Channel ?? null,
      paymentNo: d.PaymentNo ?? null,
      qr: d.QrString ?? d.QrImage ?? d.Qr ?? d.QrTemplate ?? null,
      expiredAt: d.Expired ?? null,
    },
  };
}

interface TrxData {
  TransactionId?: number | string;
  ReferenceId?: string;
  Amount?: number | string;
  Status?: number | string; // 0 pending, 1 success, -2 expired, 2 cancel, 5 failed
  StatusDesc?: string;
  PaidStatus?: string; // "paid"
}

export interface TransactionStatus {
  paid: boolean;
  status: number;
  amount: number;
  referenceId: string;
}

/** Cek status transaksi (sumber kebenaran untuk verifikasi callback). */
export async function getTransaction(trxId: string): Promise<IpaymuResult<TransactionStatus>> {
  const r = await ipaymuRequest<TrxData>("/transaction", { transactionId: String(trxId) });
  if (!r.ok) return r;
  const d = r.data;
  const statusNum = Number(d.Status);
  const paid = statusNum === 1 || String(d.PaidStatus).toLowerCase() === "paid";
  return {
    ok: true,
    data: {
      paid,
      status: Number.isFinite(statusNum) ? statusNum : -99,
      amount: Number(d.Amount) || 0,
      referenceId: String(d.ReferenceId ?? ""),
    },
  };
}

/** Signature callback iPaymu (pure): HMAC-SHA256 dari rawBody dengan secret VA. */
export function signCallback(va: string, rawBody: string): string {
  return crypto.createHmac("sha256", va).update(rawBody).digest("hex");
}

/**
 * Verifikasi signature callback (header X-Signature, HMAC-SHA256 dengan secret VA).
 * Best-effort defense-in-depth; kebenaran final tetap dari getTransaction().
 */
export function verifyCallbackSignature(rawBody: string, xSignature: string | null | undefined): boolean {
  if (!xSignature || !VA) return false;
  const expected = signCallback(VA, rawBody);
  try {
    return crypto.timingSafeEqual(Buffer.from(expected, "utf8"), Buffer.from(xSignature, "utf8"));
  } catch {
    return false;
  }
}
