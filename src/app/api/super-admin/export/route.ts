import { NextResponse } from "next/server";
import { createServiceClient } from "@/lib/supabase/server";
import { getActiveUser } from "@/lib/auth";
import { isSuperAdmin } from "@/lib/super-admin";

function csvCell(v: unknown): string {
  const s = v == null ? "" : String(v);
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

function csvResponse(name: string, rows: string[]): NextResponse {
  const csv = "﻿" + rows.join("\n"); // BOM agar Excel baca UTF-8
  const date = new Date().toISOString().split("T")[0];
  return new NextResponse(csv, {
    status: 200,
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="${name}-${date}.csv"`,
      "Cache-Control": "no-store",
    },
  });
}

/** Ekspor data platform (super admin). Fase 3: audit log CSV. */
export async function GET(request: Request) {
  const session = await getActiveUser();
  if (!isSuperAdmin(session)) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { searchParams } = new URL(request.url);
  const type = searchParams.get("type");
  const svc = createServiceClient();

  if (type === "audit") {
    let q = svc
      .from("security_audit_events")
      .select("id, event_type, actor_user_id, metadata, created_at")
      .order("created_at", { ascending: false })
      .limit(5000);
    const eventType = searchParams.get("eventType");
    const from = searchParams.get("from");
    const to = searchParams.get("to");
    if (eventType) q = q.eq("event_type", eventType);
    if (from) q = q.gte("created_at", from);
    if (to) q = q.lte("created_at", to);

    const { data, error } = await q;
    if (error) return NextResponse.json({ error: "Gagal memuat audit log." }, { status: 500 });
    const events = (data || []) as { event_type: string; actor_user_id: string | null; metadata: Record<string, unknown> | null; created_at: string }[];

    const ids = Array.from(new Set(events.map((e) => e.actor_user_id).filter((x): x is string => !!x)));
    const actorName = new Map<string, string>();
    if (ids.length) {
      const { data: profs } = await svc.from("profiles").select("id, full_name").in("id", ids);
      for (const p of (profs || []) as { id: string; full_name: string | null }[]) if (p.full_name) actorName.set(p.id, p.full_name);
    }

    const rows = ["waktu,event,sekolah,aktor"];
    for (const e of events) {
      const sekolah = e.metadata && typeof e.metadata.institutionName === "string" ? e.metadata.institutionName : "";
      const aktor = e.actor_user_id ? actorName.get(e.actor_user_id) ?? "" : "";
      rows.push([csvCell(new Date(e.created_at).toISOString()), csvCell(e.event_type), csvCell(sekolah), csvCell(aktor)].join(","));
    }
    return csvResponse("audit-log", rows);
  }

  return NextResponse.json({ error: "Tipe ekspor tidak dikenali" }, { status: 400 });
}
