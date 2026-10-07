import { describe, it, expect } from "vitest";
import {
  getRetakeEligibility,
  normalizeRetakeSettings,
  pickBestScore,
  isRetakeActive,
  type RetakeExamSettings,
  type RetakeSessionState,
} from "@/lib/retake";

const NOW = new Date("2026-10-08T03:00:00Z").getTime();
const exam = (over: Partial<RetakeExamSettings> = {}): RetakeExamSettings => ({
  ulang_aktif: true,
  ulang_batas_nilai: 75,
  ulang_maks: 2,
  tipe_ujian: "internal",
  waktu_selesai: "2026-10-08T05:00:00Z",
  ...over,
});
const session = (over: Partial<RetakeSessionState> = {}): RetakeSessionState => ({
  status: "submitted",
  score: 60,
  percobaan_ke: 1,
  ulang_status: null,
  ...over,
});

describe("normalizeRetakeSettings", () => {
  it("default: batas 75, maks 1 bila kolom kosong/belum dimigrasi", () => {
    expect(normalizeRetakeSettings({})).toEqual({ enabled: false, threshold: 75, maxRetakes: 1 });
    expect(normalizeRetakeSettings({ ulang_batas_nilai: null, ulang_maks: null })).toEqual({ enabled: false, threshold: 75, maxRetakes: 1 });
  });

  it("menjepit batas 0–100 dan maks 1–5", () => {
    expect(normalizeRetakeSettings({ ulang_aktif: true, ulang_batas_nilai: 140, ulang_maks: 9 })).toEqual({ enabled: true, threshold: 100, maxRetakes: 5 });
    expect(normalizeRetakeSettings({ ulang_aktif: true, ulang_batas_nilai: -3, ulang_maks: 0 })).toEqual({ enabled: true, threshold: 0, maxRetakes: 1 });
  });
});

describe("getRetakeEligibility", () => {
  it("nilai di bawah batas, belum pernah mengulang, waktu masih ada → boleh", () => {
    const r = getRetakeEligibility(exam(), session(), NOW);
    expect(r).toMatchObject({ eligible: true, threshold: 75, maxRetakes: 2, retakesUsed: 0, retakesLeft: 2 });
  });

  it("batas custom dihormati (mis. 80)", () => {
    expect(getRetakeEligibility(exam({ ulang_batas_nilai: 80 }), session({ score: 78 }), NOW).eligible).toBe(true);
    expect(getRetakeEligibility(exam({ ulang_batas_nilai: 80 }), session({ score: 80 }), NOW).reason).toBe("passed");
  });

  it("fitur mati → tidak boleh", () => {
    expect(getRetakeEligibility(exam({ ulang_aktif: false }), session(), NOW).reason).toBe("disabled");
  });

  it("nilai sudah mencapai batas → tidak perlu mengulang", () => {
    expect(getRetakeEligibility(exam(), session({ score: 75 }), NOW).reason).toBe("passed");
  });

  it("nilai belum final (essay belum dinilai) → belum bisa", () => {
    expect(getRetakeEligibility(exam(), session({ score: null }), NOW).reason).toBe("score_pending");
  });

  it("jatah habis setelah maks percobaan ulang", () => {
    // maks 2 kali mengulang → percobaan ke-3 adalah yang terakhir.
    const r = getRetakeEligibility(exam(), session({ percobaan_ke: 3 }), NOW);
    expect(r).toMatchObject({ eligible: false, reason: "limit_reached", retakesUsed: 2, retakesLeft: 0 });
  });

  it("sesi belum selesai / sedang mengulang → tidak boleh mulai lagi", () => {
    expect(getRetakeEligibility(exam(), session({ status: "in_progress" }), NOW).reason).toBe("not_finished");
    expect(getRetakeEligibility(exam(), session({ ulang_status: "berjalan" }), NOW).reason).toBe("retake_active");
  });

  it("waktu ujian sudah habis → tidak boleh", () => {
    expect(getRetakeEligibility(exam({ waktu_selesai: "2026-10-08T02:59:00Z" }), session(), NOW).reason).toBe("time_over");
  });

  it("ujian eksternal tidak didukung", () => {
    expect(getRetakeEligibility(exam({ tipe_ujian: "external" }), session(), NOW).reason).toBe("external");
  });

  it("ujian berisi essay tidak bisa diulang otomatis (nilai butuh koreksi guru)", () => {
    expect(getRetakeEligibility(exam({ has_essay: true }), session(), NOW).reason).toBe("has_essay");
  });

  it("skor numeric dari DB berbentuk string tetap terbaca", () => {
    expect(getRetakeEligibility(exam(), session({ score: "60.00" }), NOW).eligible).toBe(true);
  });
});

describe("pickBestScore", () => {
  it("percobaan baru lebih tinggi → pakai yang baru", () => {
    expect(pickBestScore(60, 82)).toEqual({ useAttempt: true, score: 82 });
  });

  it("percobaan baru lebih rendah atau sama → pertahankan nilai lama", () => {
    expect(pickBestScore(60, 55)).toEqual({ useAttempt: false, score: 60 });
    expect(pickBestScore(60, 60)).toEqual({ useAttempt: false, score: 60 });
  });

  it("percobaan baru belum final (null) tidak pernah menimpa", () => {
    expect(pickBestScore(60, null)).toEqual({ useAttempt: false, score: 60 });
  });

  it("nilai lama kosong → pakai percobaan baru", () => {
    expect(pickBestScore(null, 40)).toEqual({ useAttempt: true, score: 40 });
  });
});

describe("isRetakeActive", () => {
  it("hanya 'siap' dan 'berjalan' yang dianggap aktif", () => {
    expect(isRetakeActive({ ulang_status: "siap" })).toBe(true);
    expect(isRetakeActive({ ulang_status: "berjalan" })).toBe(true);
    expect(isRetakeActive({ ulang_status: null })).toBe(false);
    expect(isRetakeActive({})).toBe(false);
  });
});
