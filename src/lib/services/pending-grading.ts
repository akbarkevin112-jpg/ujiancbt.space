/**
 * Hitung siswa yang menunggu koreksi essay per ujian
 * (migration_penanda_koreksi_essay.sql → pending_grading_counts).
 *
 * Wajib dipanggil dengan service client dan HANYA dengan id ujian yang sudah
 * lolos isolasi tenant (hasil getExams / query dashboard). Sengaja bukan
 * server action supaya tidak bisa dipanggil dari browser dengan id sembarang.
 */
import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { countPendingRows, toPendingGradingCounts, type PendingGradingCounts } from "@/lib/pending-grading";
import { isMissingFunctionError } from "@/lib/services/login-devices";

const FINISHED_STATES = ["submitted", "time_expired", "exit_verified"];
/** Cara lama (sebelum migration) menarik baris sesi → dibatasi agar hemat egress. */
const FALLBACK_ROW_LIMIT = 1000;
const RPC_RETRY_MS = 5 * 60_000;
let rpcMissingUntil = 0;

export async function loadPendingGradingCounts(
  client: SupabaseClient,
  examIds: ReadonlyArray<string>
): Promise<PendingGradingCounts> {
  const ids = [...new Set(examIds.filter((id) => typeof id === "string" && id.length > 0))];
  if (ids.length === 0) return {};

  try {
    if (Date.now() >= rpcMissingUntil) {
      const { data, error } = await client.rpc("pending_grading_counts", { p_exam_ids: ids });
      if (!error) return toPendingGradingCounts(data);
      if (isMissingFunctionError(error)) rpcMissingUntil = Date.now() + RPC_RETRY_MS;
      else console.error("Gagal menghitung koreksi essay:", error);
    }

    const { data, error } = await client
      .from("student_sessions")
      .select("exam_id")
      .in("exam_id", ids)
      .in("status", FINISHED_STATES)
      .is("score", null)
      .limit(FALLBACK_ROW_LIMIT);
    if (error) {
      console.error("Gagal menghitung koreksi essay (cara lama):", error);
      return {};
    }
    return countPendingRows(data);
  } catch (err) {
    console.error("Gagal menghitung koreksi essay:", err);
    return {};
  }
}
