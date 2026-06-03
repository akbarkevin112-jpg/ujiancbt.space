"use server";

import { redirect } from "next/navigation";
import { headers } from "next/headers";
import { createServiceClient } from "@/lib/supabase/server";
import { consumeRateLimit, getClientIpFromHeaders } from "@/lib/security/rate-limit";
import { studentLoginSchema } from "@/schemas";
import { getEffectivePlan } from "@/lib/plan";
import { normalizeRosterName } from "@/lib/roster";

export interface StudentActionResponse {
  error?: string;
  success?: boolean;
}

export async function studentLoginAction(
  prevState: StudentActionResponse,
  formData: FormData
): Promise<StudentActionResponse> {
  const rawData = {
    nama: formData.get("nama"),
    kelas: formData.get("kelas"),
    token: formData.get("token"),
  };

  const parsed = studentLoginSchema.safeParse(rawData);
  if (!parsed.success) {
    const firstError = parsed.error.issues[0]?.message ?? "Input tidak valid";
    return { error: firstError };
  }

  const { nama, kelas, token } = parsed.data;
  const requestHeaders = await headers();
  const clientIp = getClientIpFromHeaders(requestHeaders);
  const rateLimit = await consumeRateLimit({
    scope: "student_login_by_ip",
    identifier: clientIp,
    maxAttempts: 80,
    windowSeconds: 300,
    blockSeconds: 600,
  });

  if (!rateLimit.allowed) {
    return {
      error: `Terlalu banyak percobaan login. Coba lagi sekitar ${rateLimit.retryAfterSeconds ?? 600} detik.`,
    };
  }

  // Gunakan Service Role untuk bypass RLS
  const supabase = createServiceClient();

  // 1. Cari ujian berdasarkan token
  const { data: exam, error: examError } = await supabase
    .from("exams")
    .select("id, waktu_mulai, waktu_selesai, institution_id")
    .eq("token", token)
    .single();

  if (examError || !exam) {
    return { error: "Token ujian tidak ditemukan atau tidak valid" };
  }

  // 2. Validasi Waktu Server
  const now = new Date();
  const startTime = new Date(exam.waktu_mulai);
  const endTime = new Date(exam.waktu_selesai);

  // Izinkan login maksimal 15 menit sebelum waktu ujian
  const earlyLoginBufferMs = 15 * 60 * 1000;
  if (now.getTime() < startTime.getTime() - earlyLoginBufferMs) {
    return { error: "Ujian belum dimulai (Tunggu hingga 15 menit sebelum ujian)" };
  }
  if (now > endTime) {
    return { error: "Waktu ujian telah berakhir" };
  }

  // 2b. Mode peserta (E2). Dibaca terpisah & defensif: bila kolom/tabel belum
  // ada (migrasi belum jalan) → perlakukan sebagai 'bebas'. Bila mode 'roster'
  // dan kelas punya daftar nama, nama wajib cocok; nama kanonik dari roster
  // disimpan agar rekap bersih. Kelas roster kosong → fail-open (jangan blokir).
  let resolvedNama = nama;
  let resolvedKelas = kelas;
  try {
    const { data: modeRow } = await supabase
      .from("exams")
      .select("peserta_mode")
      .eq("id", exam.id)
      .maybeSingle();
    const pesertaMode = (modeRow?.peserta_mode as string | undefined) ?? "bebas";

    if (pesertaMode === "roster" && exam.institution_id) {
      const { data: rosterRows, error: rosterErr } = await supabase
        .from("student_roster")
        .select("nama, kelas")
        .eq("institution_id", exam.institution_id)
        .ilike("kelas", kelas.trim());

      if (rosterErr) {
        // Tabel belum ada / error transien → fail-open (jangan sampai blokir ujian).
        console.error("Lookup roster dilewati (fail-open):", rosterErr);
      } else if ((rosterRows ?? []).length > 0) {
        const match = (rosterRows ?? []).find(
          (r) => normalizeRosterName(r.nama) === normalizeRosterName(nama)
        );
        if (!match) {
          return {
            error: `Nama "${nama}" tidak terdaftar di kelas "${kelas}" untuk ujian ini. Periksa ejaan atau hubungi pengawas.`,
          };
        }
        resolvedNama = match.nama; // nama kanonik (rapi) → rekap tanpa typo
        resolvedKelas = match.kelas; // kelas kanonik
      }
      // rosterRows kosong → kelas belum diisi: biarkan login bebas (fail-open).
    }
  } catch (rosterCatch) {
    console.error("Validasi roster fail-open:", rosterCatch);
  }

  // 3. Cek apakah sesi sudah ada
// eslint-disable-next-line @typescript-eslint/no-unused-vars
  const { data: existingSession, error: sessionError } = await supabase
    .from("student_sessions")
    .select("id, status")
    .eq("exam_id", exam.id)
    .eq("nama", resolvedNama)
    .eq("kelas", resolvedKelas)
    .single();

  let sessionId = existingSession?.id;

  if (existingSession) {
    // 4a. Resume Session Logic
    const finalStatuses = ["submitted", "exit_verified", "time_expired"];
    if (finalStatuses.includes(existingSession.status)) {
      return { error: "Anda telah menyelesaikan ujian ini" };
    }
    // Jika masih login/in_progress, lanjut gunakan ID lama
  } else {
    // 4a-bis. Penegakan kuota peserta bersamaan sesuai paket institusi.
    // FAIL-OPEN: error apa pun -> lewati cek (jangan sampai blokir ujian nyata).
    try {
      if (exam.institution_id) {
        const { data: inst } = await supabase
          .from("institutions")
          .select("plan, status, trial_ends_at, founding, max_concurrent_students")
          .eq("id", exam.institution_id)
          .single();
        if (inst) {
          const cap = getEffectivePlan(inst).limits.maxConcurrentStudents;
          const { count } = await supabase
            .from("student_sessions")
            .select("id", { count: "exact", head: true })
            .eq("institution_id", exam.institution_id)
            .in("status", ["login", "in_progress"]);
          if ((count ?? 0) >= cap) {
            return {
              error: `Kuota peserta bersamaan sekolah ini sudah penuh (maks ${cap}). Hubungi pengelola sekolah untuk meningkatkan paket.`,
            };
          }
        }
      }
    } catch (quotaErr) {
      console.error("Cek kuota dilewati (fail-open):", quotaErr);
    }

    // 4b. Buat Session Baru
    const { data: newSession, error: insertError } = await supabase
      .from("student_sessions")
      .insert({
        exam_id: exam.id,
        nama: resolvedNama,
        kelas: resolvedKelas,
        status: "login",
        institution_id: exam.institution_id,
      })
      .select("id")
      .single();

    if (insertError || !newSession) {
      console.error("Gagal membuat sesi siswa:", insertError);
      return { error: "Terjadi kesalahan sistem saat membuat sesi" };
    }
    sessionId = newSession.id;
  }

  // 5. Redirect ke portal CBT (berlaku untuk internal maupun external)
  redirect(`/exam/${sessionId}`);
}
