import { createServiceClient } from "@/lib/supabase/server";

type AuditEventInput = {
  eventType: string;
  actorUserId?: string | null;
  examId?: string | null;
  sessionId?: string | null;
  metadata?: Record<string, unknown>;
};

function isMissingAuditTable(error: { code?: string; message?: string } | null) {
  if (!error) return false;
  return error.code === "42P01" || (error.message ?? "").includes("security_audit_events");
}

export async function recordAuditEvent(input: AuditEventInput) {
  try {
    const supabase = createServiceClient();
    const { error } = await supabase
      .from("security_audit_events")
      .insert({
        event_type: input.eventType,
        actor_user_id: input.actorUserId ?? null,
        exam_id: input.examId ?? null,
        session_id: input.sessionId ?? null,
        metadata: input.metadata ?? {},
      });

    if (error) {
      if (isMissingAuditTable(error)) {
        console.warn("Audit log table belum tersedia. Jalankan phase7_security_hardening.sql.");
        return;
      }

      console.error("Gagal mencatat audit event:", error);
    }
  } catch (error) {
    console.error("Audit log fail-open:", error);
  }
}
