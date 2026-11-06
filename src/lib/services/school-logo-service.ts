import { resolveSchoolLogo } from "@/lib/school-logo";
import { createServiceClient } from "@/lib/supabase/server";

/** Logo yang boleh tampil untuk sebuah institusi. Gagal baca = tanpa logo, ujian tetap jalan. */
export async function loadSchoolLogo(institutionId: string | null | undefined): Promise<string | null> {
  if (!institutionId) return null;
  const { data } = await createServiceClient().from("institutions").select("*").eq("id", institutionId).maybeSingle();
  return resolveSchoolLogo(data);
}
