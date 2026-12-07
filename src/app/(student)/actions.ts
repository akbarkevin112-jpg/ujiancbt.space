"use server";

import { redirect } from "next/navigation";
import { headers } from "next/headers";
import { createServiceClient } from "@/lib/supabase/server";
import { consumeRateLimit, checkRateLimit, clearRateLimit, getClientIpFromHeaders } from "@/lib/security/rate-limit";
import { activeSessionsQuery } from "@/lib/exam-capacity";
import { studentLoginSchema } from "@/schemas";
import { getEffectivePlan } from "@/lib/plan";
import { normalizeRosterName } from "@/lib/roster";
import { isRetakeActive } from "@/lib/retake";
import { getSessionRetakeStatus } from "@/lib/services/retake-service";
import { getExamEffectiveEndMs, getSessionDeadlineMs } from "@/lib/exam-timing";
import { loadDurasiPerSiswa } from "@/lib/services/exam-timing-service";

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

  // Rate limit anti penebakan token massal — HANYA percobaan token GAGAL yang
  // dihitung. Satu sekolah (SEB) berbagi 1 IP publik (NAT), jadi token yang
  // BENAR tidak boleh memicu blokir bersama. Lihat checkRateLimit/clearRateLimit.
  const rateLimit = await checkRateLimit("student_login_by_ip", clientIp);
  if (!rateLimit.allowed) {
    return {
      error: `Terlalu banyak percobaan token salah. Coba lagi sekitar ${rateLimit.retryAfterSeconds ?? 600} detik.`,
    };
  }

  // Gunakan Service Role untuk bypass RLS
  const supabase = createServiceClient();

  // 1. Cari ujian berdasarkan token
  const { data: exam, error: examError } = await supabase
    .from("exams")
    .select("id, waktu_mulai, waktu_selesai, institution_id")
    .ilike("token", token) // cocok tanpa peduli huruf besar/kecil (token alfanumerik tanpa wildcard)
    .single();

  if (examError || !exam) {
    // Token salah → catat sebagai percobaan gagal (proteksi brute-force).
    await consumeRateLimit({
      scope: "student_login_by_ip", identifier: clientIp,
      maxAttempts: 100, windowSeconds: 300, blockSeconds: 600,
    });
    return { error: "Token ujian tidak ditemukan atau tidak valid" };
  }

  // Token sah → reset hitungan agar IP sekolah (banyak siswa) tidak menumpuk blokir.
  await clearRateLimit("student_login_by_ip", clientIp);

  // Gerbang "Nonaktifkan Ujian": pengajar dapat mematikan akses (kill-switch).
  // Defensif: bila kolom 'aktif' belum ada (migrasi belum jalan) → anggap aktif.
  try {
    const { data: act } = await supabase.from("exams").select("aktif").eq("id", exam.id).maybeSingle();
    if (act && act.aktif === false) {
      return { error: "Ujian sedang dinonaktifkan oleh pengajar. Hubungi pengawas." };
    }
  } catch { /* abaikan → anggap aktif */ }

  // 2. Validasi Waktu Server
  const now = new Date();
  const startTime = new Date(exam.waktu_mulai);
  const endTime = new Date(exam.waktu_selesai);

  // Izinkan login maksimal 15 menit sebelum waktu ujian
  const earlyLoginBufferMs = 15 * 60 * 1000;
  if (now.getTime() < startTime.getTime() - earlyLoginBufferMs) {
    return { error: "Ujian belum dimulai (Tunggu hingga 15 menit sebelum ujian)" };
  }
  // Mode durasi per siswa: jam selesai = batas MULAI. Lewat dari itu, siswa yang
  // SUDAH mulai masih boleh masuk lagi (mis. HP mati) sampai batas waktunya
  // sendiri; siswa baru ditolak (dicek setelah sesi ditemukan di bawah).
  const pastStartWindow = now > endTime;
  const durasiPerSiswa = pastStartWindow ? await loadDurasiPerSiswa(supabase, exam.id) : null;
  if (pastStartWindow && durasiPerSiswa === null) {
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
    .select("*")
    .eq("exam_id", exam.id)
    .eq("nama", resolvedNama)
    .eq("kelas", resolvedKelas)
    .single();

  let sessionId = existingSession?.id;

  if (existingSession) {
    // 4a. Resume Session Logic
    const finalStatuses = ["submitted", "exit_verified", "time_expired"];
    if (finalStatuses.includes(existingSession.status)) {
      // Pengulangan ujian: lanjutkan percobaan ulang yang sedang berjalan, atau
      // arahkan ke halaman selesai (di sana ada tombol "Ulangi Ujian") bila
      // siswa masih layak mengulang. Selain itu → pesan lama.
      if (isRetakeActive(existingSession)) {
        redirect(`/exam/${existingSession.id}`);
      }
      const retake = await getSessionRetakeStatus(supabase, existingSession);
      if (retake?.eligibility.eligible) {
        redirect(`/exam/${existingSession.id}/exit`);
      }
      return { error: "Anda telah menyelesaikan ujian ini" };
    }
    // Jika masih login/in_progress, lanjut gunakan ID lama — kecuali (mode
    // durasi per siswa, lewat jendela mulai) batas waktu siswa ini sudah habis.
    if (pastStartWindow) {
      const deadlineMs = getSessionDeadlineMs(
        { waktu_mulai: exam.waktu_mulai, waktu_selesai: exam.waktu_selesai, durasi_per_siswa: durasiPerSiswa },
        existingSession,
        now.getTime()
      );
      if (now.getTime() > deadlineMs) {
        return { error: "Waktu ujian Anda telah berakhir" };
      }
    }
  } else if (pastStartWindow) {
    return {
      error: `Batas waktu mulai ujian sudah lewat (pukul ${endTime.toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit", timeZone: "Asia/Jakarta" })} WIB).`,
    };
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
          const { count, error: countErr } = await activeSessionsQuery(supabase, exam.institution_id);
          if (countErr) throw countErr;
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

// ============================================================
// Cek token lebih dulu (langkah 1 login) → tentukan mode biodata.
// Tidak membuat sesi; hanya mengembalikan info ujian + daftar roster
// (bila mode roster) agar UI menampilkan form yang sesuai.
// ============================================================

export interface ExamLookupResult {
  ok?: boolean;
  error?: string;
  mapel?: string;
  pesertaMode?: "bebas" | "roster";
  /** Daftar kelas + nama dari roster. Hanya terisi bila mode roster & roster ada. */
  classes?: { kelas: string; names: string[] }[];
}

export async function lookupExamToken(token: string): Promise<ExamLookupResult> {
  const t = (token ?? "").trim();
  if (!t) return { error: "Token wajib diisi" };

  // Rate limit anti penebakan token massal — HANYA percobaan token GAGAL yang
  // dihitung. Satu sekolah (SEB) berbagi 1 IP publik, jadi token yang BENAR
  // tidak boleh memicu blokir bersama (bug "terlalu banyak percobaan" padahal
  // belum sempat mencoba).
  const requestHeaders = await headers();
  const clientIp = getClientIpFromHeaders(requestHeaders);
  const rl = await checkRateLimit("exam_lookup_by_ip", clientIp);
  if (!rl.allowed) {
    return { error: `Terlalu banyak percobaan token salah. Coba lagi sekitar ${rl.retryAfterSeconds ?? 300} detik.` };
  }

  const supabase = createServiceClient();
  const { data: exam, error: examError } = await supabase
    .from("exams")
    .select("id, mapel, waktu_mulai, waktu_selesai, institution_id")
    .ilike("token", t) // cocok tanpa peduli huruf besar/kecil
    .maybeSingle();

  if (examError || !exam) {
    // Token salah → catat percobaan gagal (proteksi brute-force).
    await consumeRateLimit({
      scope: "exam_lookup_by_ip", identifier: clientIp,
      maxAttempts: 100, windowSeconds: 300, blockSeconds: 300,
    });
    return { error: "Token ujian tidak ditemukan atau tidak valid" };
  }

  // Token sah → reset hitungan agar IP sekolah tidak terblokir karena ramai login.
  await clearRateLimit("exam_lookup_by_ip", clientIp);

  // Gerbang "Nonaktifkan Ujian" — umpan balik lebih awal sebelum isi biodata.
  // Defensif: bila kolom 'aktif' belum ada → anggap aktif.
  try {
    const { data: act } = await supabase.from("exams").select("aktif").eq("id", exam.id).maybeSingle();
    if (act && act.aktif === false) {
      return { error: "Ujian sedang dinonaktifkan oleh pengajar. Hubungi pengawas." };
    }
  } catch { /* abaikan → anggap aktif */ }

  // Validasi waktu (sama dengan studentLoginAction) untuk umpan balik lebih awal.
  const now = new Date();
  const startTime = new Date(exam.waktu_mulai);
  const endTime = new Date(exam.waktu_selesai);
  const earlyLoginBufferMs = 15 * 60 * 1000;
  if (now.getTime() < startTime.getTime() - earlyLoginBufferMs) {
    return { error: "Ujian belum dimulai (tunggu hingga 15 menit sebelum ujian)." };
  }
  if (now > endTime) {
    // Mode durasi per siswa: siswa yang sudah mulai masih bisa masuk lagi sampai
    // ujian benar-benar usai; aturan rincinya ditegakkan di studentLoginAction.
    const durasiPerSiswa = await loadDurasiPerSiswa(supabase, exam.id);
    const effectiveEnd = getExamEffectiveEndMs({
      waktu_mulai: exam.waktu_mulai,
      waktu_selesai: exam.waktu_selesai,
      durasi_per_siswa: durasiPerSiswa,
    });
    if (durasiPerSiswa === null || now.getTime() > effectiveEnd) {
      return { error: "Waktu ujian telah berakhir." };
    }
  }

  // Mode peserta (defensif: kolom belum ada → 'bebas').
  let pesertaMode: "bebas" | "roster" = "bebas";
  try {
    const { data: modeRow } = await supabase
      .from("exams")
      .select("peserta_mode")
      .eq("id", exam.id)
      .maybeSingle();
    if ((modeRow?.peserta_mode as string | undefined) === "roster") pesertaMode = "roster";
  } catch (e) {
    console.error("Baca peserta_mode dilewati:", e);
  }

  let classes: { kelas: string; names: string[] }[] | undefined;
  if (pesertaMode === "roster" && exam.institution_id) {
    try {
      const { data: rosterRows, error: rErr } = await supabase
        .from("student_roster")
        .select("kelas, nama")
        .eq("institution_id", exam.institution_id)
        .order("kelas", { ascending: true })
        .order("nama", { ascending: true });
      if (!rErr && rosterRows && rosterRows.length > 0) {
        const byClass = new Map<string, string[]>();
        for (const r of rosterRows) {
          const list = byClass.get(r.kelas) ?? [];
          list.push(r.nama);
          byClass.set(r.kelas, list);
        }
        classes = Array.from(byClass.entries()).map(([kelas, names]) => ({ kelas, names }));
      }
      // roster kosong/gagal → classes undefined → form jatuh ke input bebas (fail-open).
    } catch (e) {
      console.error("Lookup roster dilewati:", e);
    }
  }

  return { ok: true, mapel: exam.mapel, pesertaMode, classes };
}
