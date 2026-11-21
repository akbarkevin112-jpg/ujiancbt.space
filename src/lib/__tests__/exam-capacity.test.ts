import { describe, it, expect } from "vitest";
import { ANSWER_GRACE_MS, AUTO_SUBMIT_SPREAD_MS, autoSubmitDelay, isPastAnswerDeadline } from "@/lib/exam-capacity";

const END = "2026-12-01T03:00:00Z";
const endMs = new Date(END).getTime();

describe("isPastAnswerDeadline", () => {
  it("menerima jawaban sebelum waktu habis", () => {
    expect(isPastAnswerDeadline(END, endMs - 1_000)).toBe(false);
  });

  it("masih menerima jawaban yang tiba sesaat setelah waktu habis", () => {
    expect(isPastAnswerDeadline(END, endMs + 5_000)).toBe(false);
    expect(isPastAnswerDeadline(END, endMs + ANSWER_GRACE_MS)).toBe(false);
  });

  it("menolak jawaban setelah masa toleransi lewat", () => {
    expect(isPastAnswerDeadline(END, endMs + ANSWER_GRACE_MS + 1)).toBe(true);
  });
});

describe("autoSubmitDelay", () => {
  it("selalu berada di dalam rentang sebaran", () => {
    expect(autoSubmitDelay(0)).toBe(0);
    expect(autoSubmitDelay(0.5)).toBe(AUTO_SUBMIT_SPREAD_MS / 2);
    expect(autoSubmitDelay(0.999)).toBeLessThan(AUTO_SUBMIT_SPREAD_MS);
  });

  it("aman untuk nilai acak di luar 0..1", () => {
    expect(autoSubmitDelay(-1)).toBe(0);
    expect(autoSubmitDelay(2)).toBe(AUTO_SUBMIT_SPREAD_MS);
  });
});
