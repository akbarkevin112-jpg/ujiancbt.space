"use client";

import { useState, useCallback, useEffect, useMemo, useRef, type ComponentProps } from "react";
import { useRouter } from "next/navigation";
import type { ExamPayload } from "@/types";
import { saveAnswer, toggleDoubt, submitExam, reportInfraction } from "@/app/(student)/exam/[sessionId]/actions";
import { AUTO_SUBMIT_RETRY_MS, autoSubmitDelay } from "@/lib/exam-capacity";
import { isRetryableSaveError, saveRetryDelay } from "@/lib/autosave-retry";
import type { AnswerPayload } from "@/app/(student)/exam/[sessionId]/actions";
import ExamTimer from "@/components/student/ExamTimer";
import QuestionNav from "@/components/student/QuestionNav";
import QuestionPanel from "@/components/student/QuestionPanel";
import QuestionPageNav from "@/components/student/QuestionPageNav";
import CbtLayout from '@/components/layout/cbt-layout';
import Button from '@/components/ui/button';
import ExtensionToolbar from "@/components/student/ExtensionToolbar";
import ExtensionPanel from "@/components/student/ExtensionPanel";
import AntiCheatGuard from "@/components/student/AntiCheatGuard";
import WaitingRoom from "@/components/student/WaitingRoom";
import ReviewModal from "@/components/student/ReviewModal";
import { beginIntentionalReload, isIntentionalReloadInFlight, RELOAD_PARAM } from "@/lib/exam-reload";
import { buildExamPages } from "@/lib/exam-pagination";

interface ExamShellProps {
  payload: ExamPayload;
  /** Mode pratinjau guru/admin: tampilan persis siswa, tapi tanpa ruang tunggu,
   *  anti-cheat, maupun simpan/kumpul ke server. */
  preview?: { backHref: string };
}

type AutosaveStatus = "idle" | "saving" | "saved" | "error";

/** Anti-cheat hanya untuk ujian sungguhan; mode pratinjau tampil apa adanya. */
function ExamGuard({
  preview,
  children,
  ...guardProps
}: ComponentProps<typeof AntiCheatGuard> & { preview: boolean }) {
  if (preview) return <>{children}</>;
  return <AntiCheatGuard {...guardProps}>{children}</AntiCheatGuard>;
}

function PreviewBanner({ backHref }: { backHref: string }) {
  return (
    <div className="fixed bottom-4 left-1/2 z-[70] flex -translate-x-1/2 items-center gap-3 rounded-full border border-[var(--color-accent)]/40 bg-[var(--color-surface)]/95 px-4 py-2 text-xs shadow-2xl backdrop-blur">
      <span className="font-bold text-[var(--color-accent-fg)]">Mode Pratinjau</span>
      <span className="hidden text-[var(--color-text-muted)] sm:inline">Tampilan persis siswa · jawaban tidak disimpan</span>
      <a
        href={backHref}
        className="rounded-full bg-[var(--color-accent-bg)] px-3 py-1 font-semibold text-[var(--color-accent-fg)] hover:brightness-125"
      >
        Keluar
      </a>
    </div>
  );
}

function buildAnswerPayload(qType: string, value: any /* eslint-disable-line @typescript-eslint/no-explicit-any */): AnswerPayload {
  if (qType === "pilihan_ganda" || qType === "benar_salah") {
    return { type: qType, option_id: value };
  }

  if (qType === "ganda_kompleks" || qType === "menjodohkan" || qType === "matriks") {
    return { type: qType, jawaban_json: value };
  }

  if (qType === "essay" || qType === "isian_singkat") {
    return { type: qType, jawaban_teks: value };
  }

  return { type: "pilihan_ganda", option_id: value };
}

function AutosaveStatusBadge({
  status,
  message,
}: {
  status: AutosaveStatus;
  message: string;
}) {
  if (status === "idle") return null;

  const config = {
    saving: {
      label: "Menyimpan",
      className: "border-[var(--color-warning)]/30 bg-[var(--color-warning-bg)] text-[var(--color-warning-fg)]",
      dot: "bg-[var(--color-warning-fg)] animate-pulse",
    },
    saved: {
      label: "Tersimpan",
      className: "border-[var(--color-success)]/30 bg-[var(--color-success-bg)] text-[var(--color-success-fg)]",
      dot: "bg-[var(--color-success-fg)]",
    },
    error: {
      label: "Gagal menyimpan",
      className: "border-[var(--color-danger)]/30 bg-[var(--color-danger-bg)] text-[var(--color-danger-fg)]",
      dot: "bg-[var(--color-danger-fg)] animate-pulse",
    },
  }[status];

  return (
    <span
      title={message}
      className={`hidden h-9 shrink-0 items-center gap-2 rounded-lg border px-3 text-xs font-semibold sm:inline-flex ${config.className}`}
    >
      <span className={`h-2 w-2 rounded-full ${config.dot}`} />
      {config.label}
    </span>
  );
}

function ConnectionStatusBadge({ isOnline }: { isOnline: boolean }) {
  if (isOnline) return null;

  return (
    <span
      title="Koneksi perangkat sedang terputus. Jawaban terakhir mungkin belum tersimpan."
      className="hidden h-9 shrink-0 items-center gap-2 rounded-lg border border-[var(--color-danger)]/30 bg-[var(--color-danger-bg)] px-3 text-xs font-semibold text-[var(--color-danger-fg)] sm:inline-flex"
    >
      <span className="h-2 w-2 animate-pulse rounded-full bg-[var(--color-danger-fg)]" />
      Offline
    </span>
  );
}

export default function ExamShell({ payload, preview }: ExamShellProps) {
  const router = useRouter();
  const { session, exam, questions, savedAnswers, doubtedQuestions, serverTime, schoolLogoUrl } = payload;
  const isPreview = Boolean(preview);

  // Kunci persisten (server). Buka-ulang sesi in_progress (restart/reload) →
  // kunci + dihitung pelanggaran (lihat efek di bawah).
  const sessionLocked = session.locked === true;
  const sessionResumed = session.resumed === true;
  const initialLocked = sessionLocked || sessionResumed;
  const initialLockReason = session.lockReason ?? (sessionResumed ? "reload" : null);
  const subjectName = session.retake
    ? `${exam.mapel} · Percobaan ${session.retake.attempt} dari ${session.retake.maxAttempts}`
    : exam.mapel;

  const [isWaiting, setIsWaiting] = useState(() => {
    if (isPreview) return false;
    const serverNow = new Date(serverTime).getTime();
    const startTime = new Date(exam.waktu_mulai).getTime();
    return serverNow < startTime;
  });

  const [currentPageIndex, setCurrentPageIndex] = useState(0);
  const [answers, setAnswers] = useState<Record<string, any /* eslint-disable-line @typescript-eslint/no-explicit-any */>>(savedAnswers);
  const [doubts, setDoubts] = useState<Set<string>>(new Set(doubtedQuestions));
  const [canSubmit, setCanSubmit] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isTimeUp, setIsTimeUp] = useState(false);
  const [timeUpMessage, setTimeUpMessage] = useState("Sistem sedang menyimpan jawaban terakhir sebelum mengumpulkan ujian otomatis.");
  const [alertMessage, setAlertMessage] = useState<string | null>(null);
  const [saveStatus, setSaveStatus] = useState<AutosaveStatus>("idle");
  const [saveMessage, setSaveMessage] = useState("");
  const [isOnline, setIsOnline] = useState(() =>
    typeof navigator === "undefined" ? true : navigator.onLine
  );
  const saveRequestId = useRef(0);
  const pendingSaveTimers = useRef(new Map<string, ReturnType<typeof setTimeout>>());
  const pendingSavePayloads = useRef(new Map<string, AnswerPayload>());
  const inFlightSaves = useRef(new Set<Promise<void>>());
  // Percobaan ulang autosave per soal: versi jawaban terbaru yang wajib tersimpan + jumlah percobaan.
  const latestSavePayloads = useRef(new Map<string, AnswerPayload>());
  const saveRetryAttempts = useRef(new Map<string, number>());
  const scheduleSaveRetryRef = useRef<(questionId: string, payload: AnswerPayload) => number | null>(() => null);
  const retryPendingNowRef = useRef<() => void>(() => {});
  const unmounted = useRef(false);
  const autoSubmitStarted = useRef(false);
  const blockUnloadRef = useRef(false);
  const resumeHandledRef = useRef(false);

  const [showReview, setShowReview] = useState(false);
  const [showRefreshConfirm, setShowRefreshConfirm] = useState(false);
  const [openExtensions, setOpenExtensions] = useState<string[]>([]);
  const [activeZIndex, setActiveZIndex] = useState(100);

  const questionIds = questions.map((q) => q.id);
  const answeredSet = new Set(Object.keys(answers));
  const isLocked = isSubmitting || isTimeUp;

  // Blok soal "terikat" (stimulus berseri): pemimpin diikuti soal-soal
  // ber-terikat_sebelumnya. Hitung rentang per indeks (1-based) untuk diberi
  // tahu ke siswa. Urutan `questions` sudah final (post-acak; blok dijaga utuh).
  const linkedBlocks = useMemo(() => {
    const map = new Map<number, { start: number; end: number; isFirst: boolean }>();
    let i = 0;
    while (i < questions.length) {
      let j = i + 1;
      while (j < questions.length && questions[j].terikat_sebelumnya) j++;
      if (j - i >= 2) {
        for (let k = i; k < j; k++) {
          map.set(k, { start: i + 1, end: j, isFirst: k === i });
        }
      }
      i = j;
    }
    return map;
  }, [questions]);

  // Susun soal jadi "halaman" (lihat lib/exam-pagination.ts untuk aturan
  // penggabungan lengkap: N seragam + blok berantai + gabungan custom).
  const soalPerHalaman = Math.max(1, exam.soal_per_halaman || 1);
  const pages = useMemo(() => buildExamPages(questions, soalPerHalaman), [questions, soalPerHalaman]);

  // Indeks soal (flat) -> indeks halaman, untuk lompat cepat dari navigasi/review.
  const questionIndexToPage = useMemo(() => {
    const map = new Map<number, number>();
    pages.forEach((page, pageIdx) => {
      page.forEach((qIdx) => map.set(qIdx, pageIdx));
    });
    return map;
  }, [pages]);

  const currentPageIndices = pages[currentPageIndex] ?? [];
  const currentPageQuestions = currentPageIndices.map((i) => questions[i]).filter(Boolean);
  const isFirstPage = currentPageIndex === 0;
  const isLastPage = currentPageIndex >= pages.length - 1;

  const navigateToQuestionIndex = useCallback(
    (qIdx: number) => {
      const pageIdx = questionIndexToPage.get(qIdx);
      if (pageIdx !== undefined) setCurrentPageIndex(pageIdx);
    },
    [questionIndexToPage]
  );

  // Gabungan ekstensi yang diizinkan untuk semua soal di halaman aktif.
  const currentQuestionExts = Array.from(
    new Set(
      currentPageQuestions.flatMap((q) =>
        q.allowed_extensions === null || q.allowed_extensions === undefined
          ? exam.allowed_extensions || []
          : q.allowed_extensions || []
      )
    )
  );
  const autosaveIndicator = (
    <>
      <ConnectionStatusBadge isOnline={isOnline} />
      <AutosaveStatusBadge status={saveStatus} message={saveMessage} />
    </>
  );

  // Jumlah soal yang ditandai ragu-ragu (untuk pengingat saat mengumpulkan).
  const doubtedCount = questions.reduce((n, q) => n + (doubts.has(q.id) ? 1 : 0), 0);

  // Validasi pra-submit, lalu buka modal konfirmasi.
  const requestSubmit = () => {
    if (isLocked) return;
    if (saveStatus === "saving") {
      setAlertMessage("Tunggu sebentar. Jawaban terakhir masih disimpan.");
      return;
    }
    if (!isOnline) {
      setAlertMessage("Koneksi perangkat sedang terputus. Sambungkan kembali internet sebelum mengumpulkan ujian.");
      return;
    }
    if (saveStatus === "error") {
      setAlertMessage("Jawaban terakhir gagal disimpan. Periksa koneksi lalu ubah jawaban tersebut untuk mencoba menyimpan ulang.");
      return;
    }
    if (exam.tipe_ujian === "internal" && answeredSet.size < questions.length) {
      setAlertMessage(`Peringatan: Anda baru menjawab ${answeredSet.size} dari ${questions.length} soal. Wajib mengisi seluruh soal sebelum mengumpulkan ujian.`);
      return;
    }
    setShowConfirm(true);
  };

  // Tombol Kumpulkan besar + animasi, ditempatkan di bawah navigasi soal.
  const kumpulkanButton = canSubmit ? (
    <button
      type="button"
      onClick={requestSubmit}
      disabled={isLocked || saveStatus === "saving"}
      className="animate-submit-glow flex w-full items-center justify-center gap-2 rounded-[var(--radius-xl)] bg-emerald-600 px-4 py-3.5 text-base font-bold text-white shadow-lg transition-transform duration-150 hover:scale-[1.03] hover:bg-emerald-500 active:scale-100 disabled:scale-100 disabled:cursor-not-allowed disabled:opacity-60 disabled:animate-none"
    >
      <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20" fill="currentColor" className="h-5 w-5">
        <path fillRule="evenodd" d="M10 18a8 8 0 1 0 0-16 8 8 0 0 0 0 16Zm3.857-9.809a.75.75 0 0 0-1.214-.882l-3.483 4.79-1.88-1.88a.75.75 0 1 0-1.06 1.061l2.5 2.5a.75.75 0 0 0 1.137-.089l4-5.5Z" clipRule="evenodd" />
      </svg>
      Kumpulkan Ujian
    </button>
  ) : null;

  useEffect(() => {
    const handleOnline = () => {
      setIsOnline(true);
      // Koneksi pulih: jawaban yang menunggu percobaan ulang langsung dikirim.
      retryPendingNowRef.current();
    };
    const handleOffline = () => {
      setIsOnline(false);
      setSaveStatus("error");
      setSaveMessage("Koneksi perangkat terputus. Jawaban terakhir mungkin belum tersimpan.");
    };

    window.addEventListener("online", handleOnline);
    window.addEventListener("offline", handleOffline);

    return () => {
      window.removeEventListener("online", handleOnline);
      window.removeEventListener("offline", handleOffline);
    };
  }, []);

  // Cegah reload/tutup tab tak sengaja saat ujian internal sedang berlangsung,
  // supaya siswa tidak kehilangan progres karena salah pencet. Submit & waktu
  // habis memakai router.push (navigasi klien) yang TIDAK memicu beforeunload,
  // jadi alur normal tidak terganggu.
  useEffect(() => {
    blockUnloadRef.current = !isPreview && !isWaiting && !isLocked && exam.tipe_ujian === "internal";
  }, [isPreview, isWaiting, isLocked, exam.tipe_ujian]);

  useEffect(() => {
    const handleBeforeUnload = (event: BeforeUnloadEvent) => {
      if (isIntentionalReloadInFlight()) return; // tombol "Muat ulang" → tanpa dialog
      if (!blockUnloadRef.current) return;
      event.preventDefault();
      event.returnValue = "";
    };
    window.addEventListener("beforeunload", handleBeforeUnload);
    return () => window.removeEventListener("beforeunload", handleBeforeUnload);
  }, []);

  // Bersihkan penanda reload (?c=1) dari URL setelah server membacanya, supaya
  // reload manual (mis. F5) berikutnya tetap dianggap pelanggaran seperti biasa.
  useEffect(() => {
    if (typeof window === "undefined") return;
    const url = new URL(window.location.href);
    if (url.searchParams.has(RELOAD_PARAM)) {
      url.searchParams.delete(RELOAD_PARAM);
      window.history.replaceState(null, "", url.pathname + url.search + url.hash);
    }
  }, []);

  // Buka-ulang sesi yang sedang berlangsung (indikasi restart/tutup paksa/power)
  // dihitung sebagai pelanggaran SEKALI — layar otomatis terkunci (initialLocked),
  // butuh PIN pengawas. Tidak menambah hitungan bila memang sudah terkunci.
  useEffect(() => {
    if (resumeHandledRef.current) return;
    resumeHandledRef.current = true;
    if (sessionResumed && !sessionLocked) {
      reportInfraction(session.id, "reload").catch((err) => console.error("Gagal lapor:", err));
    }
  }, [sessionResumed, sessionLocked, session.id]);

  useEffect(() => {
    const timers = pendingSaveTimers.current;
    const payloads = pendingSavePayloads.current;
    unmounted.current = false;

    return () => {
      unmounted.current = true;
      timers.forEach((timer) => clearTimeout(timer));
      timers.clear();
      payloads.clear();
    };
  }, []);

  // === Handlers ===

  const runAutosave = useCallback(
    (questionId: string, payload: AnswerPayload) => {
      const requestId = ++saveRequestId.current;
      setSaveStatus("saving");
      setSaveMessage("Menyimpan jawaban terakhir...");

      const savePromise = saveAnswer(session.id, questionId, payload)
        .then((result) => {
          if (result.error) {
            // Gangguan sementara dijadwalkan ulang otomatis; penolakan yang benar tidak.
            const retryIn = isRetryableSaveError(result.error) ? scheduleSaveRetryRef.current(questionId, payload) : null;
            if (requestId !== saveRequestId.current) return;
            setSaveStatus("error");
            setSaveMessage(
              retryIn ? `Server sedang sibuk. Jawaban dicoba simpan ulang dalam ${Math.round(retryIn / 1000)} detik...` : result.error
            );
            return;
          }

          if (latestSavePayloads.current.get(questionId) === payload) saveRetryAttempts.current.delete(questionId);
          if (requestId !== saveRequestId.current) return;
          setSaveStatus("saved");
          setSaveMessage("Jawaban terakhir sudah tersimpan.");
        })
        .catch(() => {
          const retryIn = scheduleSaveRetryRef.current(questionId, payload);
          if (requestId !== saveRequestId.current) return;
          setSaveStatus("error");
          setSaveMessage(
            retryIn
              ? `Koneksi terputus. Jawaban dicoba simpan ulang otomatis dalam ${Math.round(retryIn / 1000)} detik...`
              : "Gagal menyimpan jawaban. Periksa koneksi internet."
          );
        })
        .finally(() => {
          inFlightSaves.current.delete(savePromise);
        });

      inFlightSaves.current.add(savePromise);
      return savePromise;
    },
    [session.id]
  );

  // Jadwalkan simpan ulang untuk jawaban yang gagal tersimpan. Mengembalikan jeda (ms),
  // atau null bila tidak perlu: jawaban sudah berubah, versi baru sudah antre, atau
  // halaman ujian sudah ditinggalkan. Antrean ini ikut dikirim saat waktu habis.
  const scheduleSaveRetry = useCallback(
    (questionId: string, payload: AnswerPayload): number | null => {
      if (unmounted.current) return null;
      if (latestSavePayloads.current.get(questionId) !== payload) return null;
      if (pendingSavePayloads.current.has(questionId)) return null;

      const attempt = saveRetryAttempts.current.get(questionId) ?? 0;
      saveRetryAttempts.current.set(questionId, attempt + 1);
      const delay = saveRetryDelay(attempt);

      pendingSavePayloads.current.set(questionId, payload);
      const timer = setTimeout(() => {
        const latest = pendingSavePayloads.current.get(questionId);
        pendingSaveTimers.current.delete(questionId);
        pendingSavePayloads.current.delete(questionId);
        if (latest) runAutosave(questionId, latest);
      }, delay);
      pendingSaveTimers.current.set(questionId, timer);
      return delay;
    },
    [runAutosave]
  );

  useEffect(() => {
    scheduleSaveRetryRef.current = scheduleSaveRetry;
  }, [scheduleSaveRetry]);

  const flushPendingAutosaves = useCallback(
    async (timeoutMs = 3000) => {
      const queued = Array.from(pendingSavePayloads.current.entries());

      for (const [questionId] of queued) {
        const timer = pendingSaveTimers.current.get(questionId);
        if (timer) {
          clearTimeout(timer);
          pendingSaveTimers.current.delete(questionId);
        }
      }

      for (const [questionId, payload] of queued) {
        pendingSavePayloads.current.delete(questionId);
        runAutosave(questionId, payload);
      }

      const activeSaves = Array.from(inFlightSaves.current);
      if (activeSaves.length === 0) return true;

      const timeout = new Promise<false>((resolve) => {
        window.setTimeout(() => resolve(false), timeoutMs);
      });

      return Promise.race([
        Promise.allSettled(activeSaves).then(() => true),
        timeout,
      ]);
    },
    [runAutosave]
  );

  useEffect(() => {
    retryPendingNowRef.current = () => {
      if (pendingSavePayloads.current.size > 0) void flushPendingAutosaves(0);
    };
  }, [flushPendingAutosaves]);

  const queueAutosave = useCallback(
    (questionId: string, payload: AnswerPayload, delayMs: number) => {
      // Jawaban baru menggantikan versi yang sedang menunggu percobaan ulang.
      latestSavePayloads.current.set(questionId, payload);
      saveRetryAttempts.current.delete(questionId);
      pendingSavePayloads.current.set(questionId, payload);

      const existingTimer = pendingSaveTimers.current.get(questionId);
      if (existingTimer) {
        clearTimeout(existingTimer);
      }

      if (delayMs <= 0) {
        pendingSavePayloads.current.delete(questionId);
        pendingSaveTimers.current.delete(questionId);
        runAutosave(questionId, payload);
        return;
      }

      setSaveStatus("saving");
      setSaveMessage("Menunggu jeda ketik untuk menyimpan jawaban...");

      const timer = setTimeout(() => {
        const latestPayload = pendingSavePayloads.current.get(questionId);
        pendingSaveTimers.current.delete(questionId);
        pendingSavePayloads.current.delete(questionId);
        if (latestPayload) {
          runAutosave(questionId, latestPayload);
        }
      }, delayMs);

      pendingSaveTimers.current.set(questionId, timer);
    },
    [runAutosave]
  );

  const handleAnswerChange = useCallback(
    async (qId: string, qType: string, value: any /* eslint-disable-line @typescript-eslint/no-explicit-any */) => {
      if (isLocked) return;
      if (!qId) return;

      setAnswers((prev) => {
        const newAnswers = { ...prev };

        // Cek jika kosong
        const isEmpty =
          value === null ||
          (Array.isArray(value) && value.length === 0) ||
          (typeof value === "string" && value.trim() === "");

        if (isEmpty) {
          delete newAnswers[qId];
        } else {
          newAnswers[qId] = value;
        }

        return newAnswers;
      });

      if (isPreview) return; // pratinjau: jawaban hanya di layar, tidak dikirim ke server

      const payload = buildAnswerPayload(qType || "pilihan_ganda", value);
      const shouldDebounce = qType === "essay" || qType === "isian_singkat";
      queueAutosave(qId, payload, shouldDebounce ? 800 : 0);
    },
    [isLocked, isPreview, queueAutosave]
  );

  const handleToggleDoubt = useCallback(
    async (qId: string) => {
      if (isLocked) return;
      if (!qId) return;
      const newIsDoubted = !doubts.has(qId);
      setDoubts((prev) => {
        const next = new Set(prev);
        if (newIsDoubted) {
          next.add(qId);
        } else {
          next.delete(qId);
        }
        return next;
      });
      if (isPreview) return;
      await toggleDoubt(session.id, qId, newIsDoubted);
    },
    [session.id, doubts, isLocked, isPreview]
  );

  const handleTimeUp = useCallback(async () => {
    if (autoSubmitStarted.current) return;
    if (isPreview) {
      autoSubmitStarted.current = true;
      setAlertMessage("Waktu pratinjau habis. Di ujian sungguhan, jawaban siswa otomatis dikumpulkan di titik ini.");
      return;
    }

    autoSubmitStarted.current = true;
    setIsSubmitting(true);
    setIsTimeUp(true);
    setShowConfirm(false);
    setSaveStatus("saving");
    setSaveMessage("Waktu habis. Menyimpan jawaban terakhir sebelum submit otomatis...");
    setTimeUpMessage("Waktu habis. Sistem sedang menyimpan jawaban terakhir sebelum mengumpulkan ujian otomatis.");

    // Saat waktu habis, ratusan siswa menyimpan bersamaan, jadi tunggu konfirmasi lebih lama.
    const flushed = await flushPendingAutosaves(10000);
    if (!flushed) {
      setTimeUpMessage("Jawaban terakhir belum mendapat konfirmasi penuh, sistem tetap mengumpulkan jawaban yang sudah diterima server.");
    } else {
      setTimeUpMessage("Jawaban sudah tersimpan. Ujian sedang dikumpulkan otomatis (bisa sampai 1 menit), jangan tutup halaman ini.");
    }

    // Sebar pengumpulan beberapa detik supaya server tidak menerima semua siswa di detik yang sama.
    await new Promise((resolve) => window.setTimeout(resolve, autoSubmitDelay()));

    // Server ramai atau koneksi sempat putus: coba lagi beberapa kali sebelum menyerah.
    let res: Awaited<ReturnType<typeof submitExam>> = { error: "Gagal mengumpulkan ujian." };
    for (let attempt = 0; attempt <= AUTO_SUBMIT_RETRY_MS.length; attempt++) {
      try {
        res = await submitExam(session.id, "time_expired");
      } catch {
        res = { error: "Koneksi terputus saat mengumpulkan ujian. Jawaban yang sudah tersimpan tetap aman." };
      }
      if (!res.error || attempt === AUTO_SUBMIT_RETRY_MS.length) break;
      setTimeUpMessage("Server sedang ramai. Mencoba mengumpulkan ujian lagi...");
      await new Promise((resolve) => window.setTimeout(resolve, AUTO_SUBMIT_RETRY_MS[attempt]));
    }
    if (res.error) {
      setSaveStatus("error");
      setSaveMessage(res.error);
      setTimeUpMessage(res.error);
      return;
    }

    if (res.redirect) {
      router.push(res.redirect);
    }
  }, [flushPendingAutosaves, session.id, router, isPreview]);

  const handleSubmit = useCallback(async () => {
    if (isPreview) {
      setShowConfirm(false);
      setAlertMessage("Ini mode pratinjau — di ujian sungguhan, jawaban siswa dikumpulkan di titik ini. Tidak ada yang disimpan.");
      return;
    }
    if (!isOnline) {
      setAlertMessage("Koneksi perangkat sedang terputus. Sambungkan kembali internet sebelum mengumpulkan ujian.");
      return;
    }

    if (saveStatus === "saving") {
      setAlertMessage("Tunggu sebentar. Jawaban terakhir masih disimpan.");
      return;
    }

    if (saveStatus === "error") {
      setAlertMessage("Jawaban terakhir gagal disimpan. Periksa koneksi lalu ubah jawaban tersebut untuk mencoba menyimpan ulang.");
      return;
    }

    setIsSubmitting(true);
    const res = await submitExam(session.id, "submitted");
    if (res.error) {
      setAlertMessage(res.error);
      setIsSubmitting(false);
      setShowConfirm(false);
      return;
    }
    if (res.redirect) {
      router.push(res.redirect);
    }
  }, [isPreview, isOnline, saveStatus, session.id, router]);

  const handleCanSubmitChange = useCallback((value: boolean) => {
    setCanSubmit(value);
  }, []);

  const toggleExtension = useCallback((id: string) => {
    setOpenExtensions((prev) =>
      prev.includes(id) ? prev.filter((e) => e !== id) : [...prev, id]
    );
    setActiveZIndex((z) => z + 1);
  }, []);

  const bringToFront = useCallback(() => {
    setActiveZIndex((z) => z + 1);
  }, []);

  const QUOTES = [
    "“Pendidikan adalah senjata paling mematikan di dunia, karena dengan pendidikan, Anda dapat mengubah dunia.” — Nelson Mandela",
    "“Hiduplah seolah engkau mati besok. Belajarlah seolah engkau hidup selamanya.” — Mahatma Gandhi",
    "“Pendidikan bukanlah proses mengisi wadah yang kosong. Pendidikan adalah proses menyalakan api pikiran.” — W.B. Yeats",
    "“Jangan pernah berhenti belajar, karena hidup tak pernah berhenti mengajarkan.” — Kirill Korshikov",
    "“Investasi dalam pengetahuan selalu membayar bunga terbaik.” — Benjamin Franklin",
  ];
  const [quote] = useState(() => QUOTES[Math.floor(Math.random() * QUOTES.length)]);

  const handleInfraction = useCallback(async () => {
    if (isPreview) return;
    // Jalankan action di background secara asinkron tanpa menunggu
    reportInfraction(session.id).catch((err) => console.error("Gagal lapor:", err));
  }, [isPreview, session.id]);

  // Muat ulang halaman dengan AMAN (tombol "Muat ulang"):
  //  1) simpan dulu jawaban yang masih tertunda,
  //  2) tandai reload disengaja → AntiCheatGuard tidak menghitung blur/
  //     fullscreen-exit dan beforeunload tidak memunculkan dialog,
  //  3) reload dengan penanda ?c=1 → server tidak mengunci sesi (resumed).
  // Jawaban tersimpan otomatis dimuat ulang (savedAnswers) & waktu tetap dari server.
  const handleManualRefresh = useCallback(async () => {
    beginIntentionalReload();
    setShowRefreshConfirm(false);
    try {
      await flushPendingAutosaves(3000);
    } catch (err) {
      console.error("Gagal menyimpan jawaban sebelum muat ulang:", err);
    }
    const target = `${window.location.pathname}?${RELOAD_PARAM}=1`;
    window.location.replace(target);
  }, [flushPendingAutosaves]);

  // Tombol "Muat ulang" di header (ikon). Nonaktif saat terkunci/submit.
  const refreshControl = (
    <button
      type="button"
      onClick={() => setShowRefreshConfirm(true)}
      disabled={isLocked}
      aria-label="Muat ulang halaman"
      title="Muat ulang halaman"
      className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-[var(--color-border)] bg-[var(--color-surface-light)] text-[var(--color-text-muted)] transition-colors hover:bg-[var(--color-surface-hover)] hover:text-[var(--color-text)] disabled:cursor-not-allowed disabled:opacity-50"
    >
      <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20" fill="currentColor" className="h-4 w-4">
        <path fillRule="evenodd" d="M15.312 11.424a5.5 5.5 0 0 1-9.201 2.466l-.312-.311h1.633a.75.75 0 0 0 0-1.5H3.75a.75.75 0 0 0-.75.75v3.682a.75.75 0 0 0 1.5 0v-1.762l.343.343a7 7 0 0 0 11.712-3.138.75.75 0 0 0-1.443-.39ZM4.688 8.576a5.5 5.5 0 0 1 9.201-2.466l.312.311h-1.633a.75.75 0 0 0 0 1.5h3.682a.75.75 0 0 0 .75-.75V3.498a.75.75 0 0 0-1.5 0v1.762l-.343-.343A7 7 0 0 0 3.245 8.055a.75.75 0 0 0 1.443.39Z" clipRule="evenodd" />
      </svg>
    </button>
  );

  // Modal konfirmasi muat ulang (dipakai di kedua mode ujian).
  const refreshConfirmModal = showRefreshConfirm ? (
    <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm">
      <div className="w-full max-w-md rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface-light)] p-6 shadow-2xl">
        <h2 className="flex items-center gap-2 text-lg font-bold">
          <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20" fill="currentColor" className="h-5 w-5 text-[var(--color-primary-light)]">
            <path fillRule="evenodd" d="M15.312 11.424a5.5 5.5 0 0 1-9.201 2.466l-.312-.311h1.633a.75.75 0 0 0 0-1.5H3.75a.75.75 0 0 0-.75.75v3.682a.75.75 0 0 0 1.5 0v-1.762l.343.343a7 7 0 0 0 11.712-3.138.75.75 0 0 0-1.443-.39ZM4.688 8.576a5.5 5.5 0 0 1 9.201-2.466l.312.311h-1.633a.75.75 0 0 0 0 1.5h3.682a.75.75 0 0 0 .75-.75V3.498a.75.75 0 0 0-1.5 0v1.762l-.343-.343A7 7 0 0 0 3.245 8.055a.75.75 0 0 0 1.443.39Z" clipRule="evenodd" />
          </svg>
          Muat Ulang Halaman?
        </h2>
        <p className="mt-3 text-sm text-[var(--color-text-muted)]">
          Halaman ujian akan dimuat ulang dan lanjut dari posisi terakhir. Jawaban
          yang sudah tersimpan tidak akan hilang dan waktu ujian tetap berjalan.
          Tindakan ini <strong className="text-[var(--color-text)]">tidak dihitung sebagai pelanggaran</strong>.
        </p>
        <div className="mt-6 flex items-center justify-end gap-3">
          <Button variant="secondary" size="sm" onClick={() => setShowRefreshConfirm(false)}>
            Batal
          </Button>
          <Button size="sm" onClick={handleManualRefresh}>
            Ya, Muat Ulang
          </Button>
        </div>
      </div>
    </div>
  ) : null;

  if (isWaiting) {
    return (
      <WaitingRoom
        mapel={exam.mapel}
        waktuMulai={exam.waktu_mulai}
        serverTime={serverTime}
        studentName={session.nama}
        onStart={() => setIsWaiting(false)}
      />
    );
  }

  if (exam.tipe_ujian === "external") {
    return (
      <AntiCheatGuard onInfraction={handleInfraction} examId={exam.id} sessionId={session.id} initialLocked={initialLocked} initialLockReason={initialLockReason}>
        <CbtLayout
          subjectName={exam.mapel}
          logoUrl={schoolLogoUrl}
          timer={
            <ExamTimer
              waktuSelesai={exam.waktu_selesai}
              serverTime={serverTime}
              durasiMinimal={exam.durasi_minimal_tombol_selesai}
              waktuMulai={exam.mulai_pengerjaan ?? exam.waktu_mulai}
              onTimeUp={handleTimeUp}
              onCanSubmit={handleCanSubmitChange}
            />
          }
          refreshButton={refreshControl}
          submitButton={
            canSubmit ? (
              <div className="flex items-center gap-2">
                {autosaveIndicator}
                <Button
                  variant="primary"
                  size="sm"
                  onClick={() => setShowConfirm(true)}
                  disabled={isLocked || saveStatus === "saving"}
                  className="!bg-emerald-600 hover:!bg-emerald-500"
                >
                  Akhiri Ujian
                </Button>
              </div>
            ) : null
          }
          navigation={
            <div className="flex h-full flex-col rounded-[var(--radius-xl)] border border-[var(--color-border)] bg-[var(--color-surface-light)] p-5 text-center">
              <h3 className="mb-4 text-sm font-bold text-[var(--color-primary-light)]">Motivasi Hari Ini</h3>
              <p className="text-sm italic text-[var(--color-text-muted)] leading-relaxed flex-1">
                {quote}
              </p>
              
              <div className="mt-8 pt-6 border-t border-[var(--color-border)] text-left">
                <p className="text-xs text-[var(--color-text-muted)] mb-3">
                  <strong>Penting:</strong><br/>
                  Soal ujian berada di dalam Formulir/Platform Eksternal di area utama.
                  <br/><br/>
                  Pastikan Anda juga menekan tombol <strong className="text-emerald-400">Submit/Kirim</strong> di formulir soal tersebut terlebih dahulu, baru menekan tombol <strong>Akhiri Ujian</strong> pada bagian atas layar ini.
                </p>
              </div>
            </div>
          }
        >
          <div className="flex h-full min-h-[75vh] w-full flex-col overflow-hidden rounded-[var(--radius-xl)] border border-[var(--color-border)] bg-white">
            {exam.link_eksternal ? (
              <iframe
                src={exam.link_eksternal}
                className="h-full w-full flex-1 border-0"
                allow="autoplay; fullscreen; microphone; camera"
                title="External Exam Form"
              />
            ) : (
              <div className="flex flex-1 items-center justify-center p-8 text-center text-black">
                Link eksternal belum dikonfigurasi.
              </div>
            )}
          </div>
        </CbtLayout>

        {refreshConfirmModal}

        {/* Confirm Submit Modal for External */}
        {showConfirm && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm">
            <div className="w-full max-w-md rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface-light)] p-6 shadow-2xl">
              <h2 className="text-lg font-bold">Akhiri Ujian Ini?</h2>
              <p className="mt-2 text-sm text-[var(--color-text-muted)]">
                Sekali lagi, pastikan Anda sudah menekan tombol <strong className="text-emerald-400">Kirim/Submit</strong> pada halaman soal (formulir) sebelum mengakhiri sesi portal ini.
              </p>
              <div className="mt-6 flex items-center justify-end gap-3">
                <Button variant="secondary" size="sm" onClick={() => setShowConfirm(false)} disabled={isSubmitting}>Batal</Button>
                <Button size="sm" onClick={handleSubmit} disabled={isSubmitting} loading={isSubmitting} className="!bg-emerald-600 hover:!bg-emerald-500">
                  {isSubmitting ? "Menyelesaikan..." : "Ya, Akhiri Ujian"}
                </Button>
              </div>
            </div>
          </div>
        )}
      </AntiCheatGuard>
    );
  }

  return (
    <ExamGuard preview={isPreview} onInfraction={handleInfraction} examId={exam.id} sessionId={session.id} initialLocked={initialLocked} initialLockReason={initialLockReason}>
      {preview && <PreviewBanner backHref={preview.backHref} />}
      <CbtLayout
        subjectName={subjectName}
        logoUrl={schoolLogoUrl}
        timer={
          <ExamTimer
            waktuSelesai={exam.waktu_selesai}
            serverTime={serverTime}
            durasiMinimal={exam.durasi_minimal_tombol_selesai}
            waktuMulai={exam.mulai_pengerjaan ?? exam.waktu_mulai}
            onTimeUp={handleTimeUp}
            onCanSubmit={handleCanSubmitChange}
          />
        }
        refreshButton={isPreview ? undefined : refreshControl}
        submitButton={autosaveIndicator}
        navigation={
          <div className="flex flex-col gap-4">
            <div className="rounded-[var(--radius-xl)] border border-[var(--color-border)] bg-[var(--color-surface-light)] p-3 lg:p-4">
              <h3 className="mb-3 text-sm font-bold">Navigasi Soal</h3>
              <QuestionNav
                totalQuestions={questions.length}
                pages={pages}
                currentPageIndex={currentPageIndex}
                answeredSet={answeredSet}
                doubtSet={doubts}
                questionIds={questionIds}
                onNavigate={navigateToQuestionIndex}
                disabled={isLocked}
              />
            </div>

            {/* Tombol Kumpulkan — di bawah navigasi, besar + animasi */}
            {kumpulkanButton}

            {currentQuestionExts.length > 0 && (
              <ExtensionToolbar
                allowedExtensionIds={currentQuestionExts}
                openExtensionIds={openExtensions}
                onToggleExtension={toggleExtension}
              />
            )}
          </div>
        }
      >
        {currentPageQuestions.length > 0 ? (
          <div className="flex flex-1 flex-col">
            <div className="flex flex-1 flex-col divide-y divide-[var(--color-border)] [&>*+*]:pt-6">
              {currentPageIndices.map((qIdx) => {
                const q = questions[qIdx];
                return (
                  <div key={q.id}>
                    <QuestionPanel
                      question={q}
                      questionIndex={qIdx}
                      totalQuestions={questions.length}
                      linkedBlock={linkedBlocks.get(qIdx)}
                      currentAnswer={answers[q.id] ?? null}
                      isDoubted={doubts.has(q.id)}
                      onAnswerChange={(value) => handleAnswerChange(q.id, q.jenis_soal || "pilihan_ganda", value)}
                      onToggleDoubt={() => handleToggleDoubt(q.id)}
                      disabled={isLocked}
                    />
                  </div>
                );
              })}
            </div>
            <QuestionPageNav
              isFirstPage={isFirstPage}
              isLastPage={isLastPage}
              onPrev={() => setCurrentPageIndex((p) => Math.max(0, p - 1))}
              onNext={() => setCurrentPageIndex((p) => Math.min(pages.length - 1, p + 1))}
              onOpenReview={() => setShowReview(true)}
              disabled={isLocked}
            />
          </div>
        ) : (
          <div className="flex h-full min-h-[50vh] items-center justify-center p-8 text-center text-[var(--color-text-muted)]">
            Soal belum tersedia untuk ujian ini.
          </div>
        )}
      </CbtLayout>

      {refreshConfirmModal}

      {/* Confirm Submit Modal */}
      {showConfirm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface-light)] p-6 shadow-2xl">
            <h2 className="text-lg font-bold">Kumpulkan Ujian?</h2>
            <p className="mt-2 text-sm text-[var(--color-text-muted)]">
              Anda telah menjawab <strong className="text-emerald-400">{answeredSet.size}</strong> dari{" "}
              <strong>{questions.length}</strong> soal.
              {questions.length - answeredSet.size > 0 && (
                <span className="text-amber-400">
                  {" "}
                  {questions.length - answeredSet.size} soal belum dijawab.
                </span>
              )}
            </p>
            {doubtedCount > 0 && (
              <div className="mt-3 flex items-start gap-2 rounded-lg border border-amber-500/30 bg-amber-500/10 px-3 py-2.5 text-sm text-amber-300">
                <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20" fill="currentColor" className="mt-0.5 h-4 w-4 shrink-0">
                  <path d="M3.5 2.75a.75.75 0 0 0-1.5 0v14.5a.75.75 0 0 0 1.5 0v-4.392l1.657-.348a6.449 6.449 0 0 1 4.271.572 7.948 7.948 0 0 0 5.965.524l2.078-.64A.75.75 0 0 0 18 12.25v-8.5a.75.75 0 0 0-.904-.734l-2.38.501a7.25 7.25 0 0 1-4.186-.363l-.502-.2a8.75 8.75 0 0 0-5.053-.439l-1.475.31V2.75Z" />
                </svg>
                <div className="min-w-0">
                  <p>
                    Ada <strong>{doubtedCount} soal</strong> yang kamu tandai{" "}
                    <strong>ragu-ragu</strong>. Kamu tetap bisa mengumpulkan — ini hanya pengingat.
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      setShowConfirm(false);
                      setShowReview(true);
                    }}
                    className="mt-1 font-semibold underline underline-offset-2 hover:opacity-80"
                  >
                    Periksa soal ragu dulu
                  </button>
                </div>
              </div>
            )}
            <p className="mt-3 text-sm text-red-400">
              Setelah dikumpulkan, Anda tidak bisa mengubah jawaban.
            </p>
            <div className="mt-6 flex items-center justify-end gap-3">
              <Button
                variant="secondary"
                size="sm"
                onClick={() => setShowConfirm(false)}
                disabled={isSubmitting}
              >
                Batal
              </Button>
              <Button
                size="sm"
                onClick={handleSubmit}
                disabled={isSubmitting}
                loading={isSubmitting}
                className="!bg-emerald-600 hover:!bg-emerald-500"
              >
                {isSubmitting ? "Mengumpulkan..." : "Ya, Kumpulkan"}
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* Alert Modal */}
      {alertMessage && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface-light)] p-6 shadow-2xl">
            <h2 className="text-lg font-bold text-amber-400 flex items-center gap-2">
              <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor" className="w-5 h-5">
                <path fillRule="evenodd" d="M9.401 3.003c1.155-2 4.043-2 5.197 0l7.355 12.748c1.154 2-.29 4.5-2.599 4.5H4.645c-2.309 0-3.752-2.5-2.598-4.5L9.4 3.003ZM12 8.25a.75.75 0 0 1 .75.75v3.75a.75.75 0 0 1-1.5 0V9a.75.75 0 0 1 .75-.75Zm0 8.25a.75.75 0 1 0 0-1.5.75.75 0 0 0 0 1.5Z" clipRule="evenodd" />
              </svg>
              Perhatian
            </h2>
            <p className="mt-3 text-sm text-[var(--color-text)]">
              {alertMessage}
            </p>
            <div className="mt-6 flex items-center justify-end">
              <Button size="sm" onClick={() => setAlertMessage(null)}>Mengerti</Button>
            </div>
          </div>
        </div>
      )}

      {/* Auto-Submit Time Up Overlay */}
      {isTimeUp && (
        <div className="fixed inset-0 z-[10000] flex flex-col items-center justify-center bg-black/95 backdrop-blur-3xl px-4 text-center">
          <div className="flex h-20 w-20 items-center justify-center rounded-full bg-emerald-500/20 text-emerald-500 mb-8 animate-pulse">
            <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor" className="w-10 h-10">
              <path fillRule="evenodd" d="M12 2.25c-5.385 0-9.75 4.365-9.75 9.75s4.365 9.75 9.75 9.75 9.75-4.365 9.75-9.75S17.385 2.25 12 2.25zM12.75 6a.75.75 0 00-1.5 0v6c0 .414.336.75.75.75h4.5a.75.75 0 000-1.5h-3.75V6z" clipRule="evenodd" />
            </svg>
          </div>
          <h1 className="text-3xl md:text-5xl font-black tracking-tight text-white mb-4">
            WAKTU UJIAN HABIS
          </h1>
          <p className="text-lg text-emerald-200/80 max-w-2xl leading-relaxed">
            {timeUpMessage}
          </p>
        </div>
      )}

      {/* Review Modal */}
      {showReview && !isLocked && (
        <ReviewModal
          questions={questions}
          answers={answers}
          doubts={doubts}
          onClose={() => setShowReview(false)}
          onNavigate={navigateToQuestionIndex}
        />
      )}

      {/* Extension Panels */}
      {openExtensions.map((extId) => (
        <ExtensionPanel
          key={extId}
          extensionId={extId}
          onClose={() => toggleExtension(extId)}
          zIndex={activeZIndex}
          onFocus={bringToFront}
        />
      ))}
    </ExamGuard>
  );
}
