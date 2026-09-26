// Klien Mayar.id (SERVER-ONLY). Kredensial dari ENV; jangan pernah diekspos ke browser.
//
// Autentikasi API: `Authorization: Bearer {API_KEY}` -- bukan request-signing seperti
// iPaymu. Base URL beda per mode: produksi *.mayar.id, sandbox *.mayar.io (perhatikan
// TLD-nya, gampang tertukar).
//
// KEAMANAN WEBHOOK: Mayar TIDAK menandatangani body webhook (beda dari iPaymu). Satu-
// satunya mekanisme verifikasi adalah token di query-param URL webhook yang didaftarkan
// di dashboard Mayar. Karena body webhook sepenuhnya tak bertanda tangan, callback WAJIB
// selalu re-query GET /invoice/{id} sebagai sumber kebenaran -- lihat verifyWebhookToken
// & pemakaiannya di app/api/mayar/callback/route.ts.

import { safeEqual } from "@/lib/security/safe-equal";

const MODE = process.env.MAYAR_MODE === "production" ? "production" : "sandbox";
const API_KEY = process.env.MAYAR_API_KEY ?? "";
const WEBHOOK_TOKEN = process.env.MAYAR_WEBHOOK_TOKEN ?? "";
const BASE = MODE === "production" ? "https://api.mayar.id/hl/v1" : "https://api.mayar.io/hl/v1";

/** true bila kredensial Mayar tersedia (fitur pembayaran otomatis aktif). */
export function isMayarEnabled(): boolean {
  return API_KEY.length > 0 && WEBHOOK_TOKEN.length > 0;
}

type MayarResult<T> = { ok: true; data: T } | { ok: false; error: string };

async function mayarRequest<T>(path: string, init: { method: "GET" | "POST"; body?: unknown }): Promise<MayarResult<T>> {
  if (!API_KEY) return { ok: false, error: "Mayar belum dikonfigurasi (MAYAR_API_KEY)." };

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 20000);
  try {
    const res = await fetch(`${BASE}${path}`, {
      method: init.method,
      headers: {
        Authorization: `Bearer ${API_KEY}`,
        Accept: "application/json",
        ...(init.body ? { "Content-Type": "application/json" } : {}),
      },
      body: init.body ? JSON.stringify(init.body) : undefined,
      signal: controller.signal,
    });
    const json = (await res.json().catch(() => null)) as { statusCode?: number; messages?: string; data?: T } | null;
    if (!json) return { ok: false, error: `Respons Mayar tidak valid (HTTP ${res.status}).` };
    if (!res.ok || (typeof json.statusCode === "number" && json.statusCode >= 300)) {
      return { ok: false, error: json.messages || `Mayar menolak permintaan (HTTP ${res.status}).` };
    }
    return { ok: true, data: json.data as T };
  } catch {
    return { ok: false, error: "Gagal menghubungi Mayar (timeout/jaringan)." };
  } finally {
    clearTimeout(timer);
  }
}

interface CreateInvoiceData {
  id?: string;
  transactionId?: string;
  link?: string;
  expiredAt?: number | string;
}

export interface MayarInvoice {
  id: string;
  transactionId: string | null;
  link: string;
  expiredAt: string | null;
}

/**
 * Buat invoice Mayar. Beda dari iPaymu Direct API: ini mengembalikan `link` — halaman
 * checkout ter-host di domain Mayar, pelanggan diarahkan ke sana untuk bayar (bukan
 * QR/VA yang dirender langsung di dalam app).
 */
export async function createInvoice(input: {
  name: string;
  email: string;
  mobile: string;
  description: string;
  /** Rincian item invoice (mis. harga paket + PPN sebagai baris terpisah). Total
   *  invoice = jumlah seluruh item -- tidak ada field "amount" terpisah di Mayar. */
  items: { description: string; amount: number }[];
  redirectUrl: string;
  expiredHours?: number;
  /** Dikirim sebagai extraData.refId -- id baris subscription_requests kita sendiri. */
  refId: string;
}): Promise<MayarResult<MayarInvoice>> {
  const expiredAt = new Date(Date.now() + (input.expiredHours ?? 24) * 3600_000).toISOString();
  const r = await mayarRequest<CreateInvoiceData>("/invoice/create", {
    method: "POST",
    body: {
      name: input.name,
      email: input.email,
      mobile: input.mobile,
      redirectUrl: input.redirectUrl,
      description: input.description,
      expiredAt,
      items: input.items.map((it) => ({ quantity: 1, rate: Math.round(it.amount), description: it.description })),
      extraData: { refId: input.refId },
    },
  });
  if (!r.ok) return r;
  const d = r.data;
  if (!d.id || !d.link) return { ok: false, error: "Respons Mayar tidak lengkap (id/link kosong)." };
  return {
    ok: true,
    data: {
      id: d.id,
      transactionId: d.transactionId ?? null,
      link: d.link,
      expiredAt: typeof d.expiredAt === "number" ? new Date(d.expiredAt).toISOString() : d.expiredAt ?? expiredAt,
    },
  };
}

interface InvoiceDetailData {
  id?: string;
  amount?: number | string;
  status?: string;
}

export interface MayarInvoiceStatus {
  paid: boolean;
  status: string;
  amount: number;
}

// Kosakata status yang teramati dari dokumentasi/contoh payload Mayar ("SUCCESS" di
// webhook, "unpaid" di detail invoice) -- longgar & lowercase-insensitive sengaja,
// karena dokumentasi pihak ketiga ini tidak lengkap. Verifikasi ulang dengan payload
// sandbox nyata sebelum produksi.
const PAID_STATUSES = new Set(["success", "paid", "settlement", "settled"]);

/** Cek status invoice langsung ke Mayar (re-query) -- sumber kebenaran untuk webhook. */
export async function getInvoiceDetail(invoiceId: string): Promise<MayarResult<MayarInvoiceStatus>> {
  const r = await mayarRequest<InvoiceDetailData>(`/invoice/${encodeURIComponent(invoiceId)}`, { method: "GET" });
  if (!r.ok) return r;
  const status = String(r.data.status ?? "").toLowerCase();
  return {
    ok: true,
    data: {
      paid: PAID_STATUSES.has(status),
      status,
      amount: Number(r.data.amount) || 0,
    },
  };
}

/** Verifikasi token query-param webhook -- satu-satunya mekanisme keamanan Mayar. */
export function verifyWebhookToken(providedToken: string | null): boolean {
  if (!providedToken || !WEBHOOK_TOKEN) return false;
  return safeEqual(providedToken, WEBHOOK_TOKEN);
}
