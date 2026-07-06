// Endpoint internal untuk AI Admin Sales (n8n) — membuat invoice pembayaran
// otomatis (QRIS/VA iPaymu) TANPA sesi browser. Diproteksi shared-secret header
// (X-Internal-Key), BUKAN oleh cookie/session Supabase — proxy.ts tidak
// melindungi /api/internal/* (lihat lib/supabase/middleware.ts PROTECTED_ROUTES).
//
// KEAMANAN: endpoint ini HANYA membuat invoice 'pending' lewat createGatewayInvoice
// (logika sama & sudah dikeraskan yang dipakai server action web). Aktivasi paket
// tetap eksklusif lewat webhook /api/ipaymu/callback — endpoint ini TIDAK PERNAH
// mengaktifkan paket secara langsung.
//
// Route handler MANDIRI — jangan impor file "use server".

import { NextResponse } from "next/server";
import { createServiceClient } from "@/lib/supabase/server";
import { isIpaymuEnabled } from "@/lib/ipaymu";
import { createGatewayInvoice } from "@/lib/services/gateway-payment";
import { safeEqual } from "@/lib/security/safe-equal";
import type { InstitutionPlan } from "@/types";

export const dynamic = "force-dynamic";

function unauthorized() {
  return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
}

export async function POST(request: Request): Promise<Response> {
  const secret = process.env.INTERNAL_SALES_KEY;
  if (!secret) return NextResponse.json({ error: "Endpoint belum dikonfigurasi (INTERNAL_SALES_KEY kosong)." }, { status: 503 });

  const provided = request.headers.get("x-internal-key") || "";
  if (!safeEqual(provided, secret)) return unauthorized();

  if (!isIpaymuEnabled()) return NextResponse.json({ error: "Pembayaran otomatis belum aktif." }, { status: 503 });

  let body: Record<string, unknown>;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Body tidak valid (harus JSON)." }, { status: 400 });
  }

  const institutionId = typeof body.institutionId === "string" ? body.institutionId : "";
  const plan = typeof body.plan === "string" ? (body.plan as InstitutionPlan) : ("" as InstitutionPlan);
  const durationMonths = Number(body.durationMonths) || 0;
  const method = body.method === "va" ? "va" : "qris";
  const channel = typeof body.channel === "string" ? body.channel : undefined;
  if (!institutionId || !plan || !durationMonths) {
    return NextResponse.json({ error: "institutionId, plan, dan durationMonths wajib diisi." }, { status: 400 });
  }

  const svc = createServiceClient();
  const { data: inst } = await svc
    .from("institutions")
    .select("id, nama, institution_type")
    .eq("id", institutionId)
    .maybeSingle();
  if (!inst) return NextResponse.json({ error: "Institusi tidak ditemukan." }, { status: 404 });
  const instRow = inst as { id: string; nama: string | null; institution_type?: string | null };
  const institutionType: "school" | "individual" = instRow.institution_type === "individual" ? "individual" : "school";

  // Kontak pemilik tenant (admin sekolah / guru mandiri) untuk data pembeli iPaymu.
  const { data: owner } = await svc
    .from("profiles")
    .select("full_name, phone")
    .eq("institution_id", institutionId)
    .in("role", ["admin", "teacher_solo"])
    .limit(1)
    .maybeSingle();
  const ownerRow = owner as { full_name?: string | null; phone?: string | null } | null;

  const origin = new URL(request.url).origin;

  const result = await createGatewayInvoice(svc, {
    institutionId,
    institutionType,
    plan,
    durationMonths,
    method,
    channel,
    buyerName: ownerRow?.full_name || instRow.nama || "Pelanggan",
    buyerEmail: "noreply@ujiancbt.space",
    buyerPhone: ownerRow?.phone || "",
    requestedBy: null,
    origin,
    rateLimitScope: "internal_sales_gateway",
    rateLimitIdentifier: institutionId,
  });

  if (result.error) return NextResponse.json({ error: result.error }, { status: 400 });
  return NextResponse.json({ invoice: result.invoice });
}
