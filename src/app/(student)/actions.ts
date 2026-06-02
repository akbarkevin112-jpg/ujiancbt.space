"use server";

import { redirect } from "next/navigation";
import { headers } from "next/headers";
import { createServiceClient } from "@/lib/supabase/server";
import { consumeRateLimit, getClientIpFromHeaders } from "@/lib/security/rate-limit";
import { studentLoginSchema } from "@/schemas";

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

  // 3. Cek apakah sesi sudah ada
// eslint-disable-next-line @typescript-eslint/no-unused-vars
  const { data: existingSession, error: sessionError } = await supabase
    .from("student_sessions")
    .select("id, status")
    .eq("exam_id", exam.id)
    .eq("nama", nama)
    .eq("kelas", kelas)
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
    // 4b. Buat Session Baru
    const { data: newSession, error: insertError } = await supabase
      .from("student_sessions")
      .insert({
        exam_id: exam.id,
        nama,
        kelas,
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
