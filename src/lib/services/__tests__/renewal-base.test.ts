import { describe, it, expect } from "vitest";
import { computeRenewalBase } from "@/lib/services/renewal-base";

describe("computeRenewalBase", () => {
  const now = new Date("2026-07-01T00:00:00.000Z");

  it("pakai 'sekarang' bila tak ada paket aktif maupun trial", () => {
    expect(computeRenewalBase(now, null, null)).toEqual(now);
  });

  it("menumpuk dari sisa paket berbayar bila masih aktif", () => {
    const planExp = "2026-07-10T00:00:00.000Z";
    expect(computeRenewalBase(now, planExp, null)).toEqual(new Date(planExp));
  });

  it("mengabaikan paket yang sudah kedaluwarsa (di masa lalu)", () => {
    const expiredPlan = "2026-06-01T00:00:00.000Z";
    expect(computeRenewalBase(now, expiredPlan, null)).toEqual(now);
  });

  it("menumpuk dari sisa trial bila trial masih jalan (mencegah trial hangus saat bayar)", () => {
    const trialEnd = "2026-07-15T00:00:00.000Z";
    expect(computeRenewalBase(now, null, trialEnd)).toEqual(new Date(trialEnd));
  });

  it("pakai yang PALING JAUH di antara plan_expires_at dan trial_ends_at", () => {
    const planExp = "2026-07-05T00:00:00.000Z";
    const trialEnd = "2026-07-20T00:00:00.000Z";
    expect(computeRenewalBase(now, planExp, trialEnd)).toEqual(new Date(trialEnd));

    const planExp2 = "2026-08-01T00:00:00.000Z";
    const trialEnd2 = "2026-07-03T00:00:00.000Z";
    expect(computeRenewalBase(now, planExp2, trialEnd2)).toEqual(new Date(planExp2));
  });

  it("mengabaikan trial yang sudah lewat", () => {
    const expiredTrial = "2026-06-15T00:00:00.000Z";
    expect(computeRenewalBase(now, null, expiredTrial)).toEqual(now);
  });
});
