import { describe, it, expect } from "vitest";
import { SAVE_RETRY_DELAYS_MS, isRetryableSaveError, saveRetryDelay } from "@/lib/autosave-retry";

describe("saveRetryDelay", () => {
  it("makin lama untuk percobaan awal", () => {
    expect(saveRetryDelay(0)).toBe(2_000);
    expect(saveRetryDelay(1)).toBe(5_000);
    expect(saveRetryDelay(2)).toBe(10_000);
  });

  it("berhenti naik di jeda terakhir", () => {
    const last = SAVE_RETRY_DELAYS_MS[SAVE_RETRY_DELAYS_MS.length - 1];
    expect(saveRetryDelay(SAVE_RETRY_DELAYS_MS.length - 1)).toBe(last);
    expect(saveRetryDelay(50)).toBe(last);
  });

  it("aman untuk nilai negatif", () => {
    expect(saveRetryDelay(-3)).toBe(2_000);
  });
});

describe("isRetryableSaveError", () => {
  it("mencoba ulang saat permintaan putus (tanpa pesan dari server)", () => {
    expect(isRetryableSaveError(undefined)).toBe(true);
    expect(isRetryableSaveError(null)).toBe(true);
  });

  it("mencoba ulang gangguan database sementara", () => {
    expect(isRetryableSaveError("Gagal menyimpan jawaban")).toBe(true);
  });

  it("tidak mengulang penolakan yang memang benar", () => {
    expect(isRetryableSaveError("Waktu ujian telah berakhir")).toBe(false);
    expect(isRetryableSaveError("Sesi sudah tidak aktif")).toBe(false);
    expect(isRetryableSaveError("Pilihan jawaban tidak valid untuk soal ini")).toBe(false);
    expect(isRetryableSaveError("Soal tidak valid untuk sesi ini")).toBe(false);
    expect(isRetryableSaveError("Tipe jawaban tidak sesuai dengan soal")).toBe(false);
  });
});
