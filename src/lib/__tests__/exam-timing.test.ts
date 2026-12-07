import { describe, expect, it } from "vitest";
import {
  getExamEffectiveEndMs,
  getMinimumDurationAnchorMs,
  getSessionDeadlineMs,
  getSessionStartMs,
  hasSessionStarted,
  normalizeDurasiPerSiswa,
} from "@/lib/exam-timing";

// Jendela 10.00–11.00 WIB (03.00–04.00 UTC).
const at = (hhmm: string) => Date.parse(`2026-12-08T${hhmm}:00+07:00`);
const iso = (hhmm: string) => new Date(at(hhmm)).toISOString();

const windowExam = { waktu_mulai: iso("10:00"), waktu_selesai: iso("11:00") };
const perStudent = { ...windowExam, durasi_per_siswa: 60 };

describe("normalizeDurasiPerSiswa", () => {
  it("kosong/nol/negatif/tak valid → null (mode default)", () => {
    for (const v of [null, undefined, "", 0, -5, "abc", Number.NaN]) {
      expect(normalizeDurasiPerSiswa(v)).toBeNull();
    }
  });
  it("membulatkan dan membatasi 24 jam", () => {
    expect(normalizeDurasiPerSiswa("90")).toBe(90);
    expect(normalizeDurasiPerSiswa(44.6)).toBe(45);
    expect(normalizeDurasiPerSiswa(99999)).toBe(1440);
  });
});

describe("hasSessionStarted", () => {
  it("login = belum, in_progress = sudah", () => {
    expect(hasSessionStarted({ status: "login" })).toBe(false);
    expect(hasSessionStarted({ status: "in_progress" })).toBe(true);
  });
  it("percobaan ulang: siap = belum, berjalan = sudah", () => {
    expect(hasSessionStarted({ status: "submitted", ulang_status: "siap" })).toBe(false);
    expect(hasSessionStarted({ status: "submitted", ulang_status: "berjalan" })).toBe(true);
  });
});

describe("getSessionDeadlineMs — mode default", () => {
  it("selalu waktu_selesai, berapa pun telatnya siswa", () => {
    const s = { status: "in_progress", waktu_login: iso("10:20"), waktu_mulai_pengerjaan: iso("10:20") };
    expect(getSessionDeadlineMs(windowExam, s, at("10:30"))).toBe(at("11:00"));
    expect(getSessionDeadlineMs({ ...windowExam, durasi_per_siswa: null }, s, at("10:30"))).toBe(at("11:00"));
  });
});

describe("getSessionDeadlineMs — durasi per siswa", () => {
  it("contoh guru: mulai 10.20 → selesai 11.20", () => {
    const s = { status: "in_progress", waktu_login: iso("10:19"), waktu_mulai_pengerjaan: iso("10:20") };
    expect(getSessionDeadlineMs(perStudent, s, at("11:05"))).toBe(at("11:20"));
  });

  it("belum mulai & jendela masih buka → dihitung mulai sekarang", () => {
    const s = { status: "login", waktu_login: iso("10:40") };
    expect(getSessionDeadlineMs(perStudent, s, at("10:41"))).toBe(at("11:41"));
  });

  it("masuk sebelum jam mulai → tetap dihitung dari jam mulai", () => {
    const s = { status: "in_progress", waktu_login: iso("09:50"), waktu_mulai_pengerjaan: iso("09:51") };
    expect(getSessionDeadlineMs(perStudent, s, at("10:30"))).toBe(at("11:00"));
  });

  it("waktu mulai tercatat lewat jendela (jeda jaringan) → dijepit ke waktu_selesai", () => {
    const s = {
      status: "in_progress",
      waktu_login: iso("10:59"),
      waktu_mulai_pengerjaan: new Date(Date.parse("2026-12-08T11:00:30+07:00")).toISOString(),
    };
    expect(getSessionDeadlineMs(perStudent, s, at("11:10"))).toBe(at("12:00"));
  });

  it("belum mulai setelah jendela tutup → tidak bisa mulai (deadline = waktu_selesai)", () => {
    expect(getSessionDeadlineMs(perStudent, null, at("11:05"))).toBe(at("11:00"));
    const retakeReady = { status: "submitted", ulang_status: "siap", waktu_login: iso("10:05") };
    expect(getSessionDeadlineMs(perStudent, retakeReady, at("11:05"))).toBe(at("11:00"));
  });

  it("sesi 'login' yang lolos gerbang sebelum jendela tutup → dihitung dari waktu login", () => {
    const s = { status: "login", waktu_login: iso("10:59") };
    expect(getSessionDeadlineMs(perStudent, s, at("11:01"))).toBe(at("11:59"));
  });

  it("kolom waktu_mulai_pengerjaan belum ada → jatuh ke waktu_login", () => {
    const s = { status: "in_progress", waktu_login: iso("10:15") };
    expect(getSessionDeadlineMs(perStudent, s, at("10:30"))).toBe(at("11:15"));
  });

  it("percobaan ulang yang berjalan memakai waktu mulai percobaan itu", () => {
    const s = {
      status: "submitted",
      ulang_status: "berjalan",
      waktu_login: iso("10:00"),
      waktu_mulai_pengerjaan: iso("10:45"),
    };
    expect(getSessionDeadlineMs(perStudent, s, at("11:10"))).toBe(at("11:45"));
  });

  it("ujian paling lambat berakhir waktu_selesai + durasi", () => {
    expect(getExamEffectiveEndMs(perStudent)).toBe(at("12:00"));
    expect(getExamEffectiveEndMs(windowExam)).toBe(at("11:00"));
  });
});

describe("getSessionStartMs", () => {
  it("null bila tak bisa mulai", () => {
    expect(getSessionStartMs(perStudent, { status: "login" }, at("11:30"))).toBeNull();
  });
});

describe("getMinimumDurationAnchorMs", () => {
  const s = { status: "in_progress", waktu_login: iso("10:20"), waktu_mulai_pengerjaan: iso("10:20") };
  it("mode default → jam mulai ujian", () => {
    expect(getMinimumDurationAnchorMs(windowExam, s, at("10:30"))).toBe(at("10:00"));
  });
  it("durasi per siswa → waktu mulai siswa", () => {
    expect(getMinimumDurationAnchorMs(perStudent, s, at("10:30"))).toBe(at("10:20"));
  });
});
