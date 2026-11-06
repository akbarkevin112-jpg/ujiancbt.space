import { describe, it, expect } from "vitest";
import { isAllowedLogoUrl, resolveSchoolLogo } from "@/lib/school-logo";
import { PLAN_LIMITS } from "@/lib/plan";

const LOGO = "https://abc.supabase.co/storage/v1/object/public/question-images/logo.png";
const SUPABASE = "https://abc.supabase.co";

const inst = (over: Record<string, unknown> = {}) =>
  ({
    plan: "pro",
    status: "active",
    trial_ends_at: null,
    founding: false,
    max_concurrent_students: 500,
    plan_expires_at: null,
    logo_url: LOGO,
    ...over,
  }) as Parameters<typeof resolveSchoolLogo>[0];

describe("resolveSchoolLogo", () => {
  it("paket Pro & Institusi menampilkan logo", () => {
    expect(resolveSchoolLogo(inst())).toBe(LOGO);
    expect(resolveSchoolLogo(inst({ plan: "institusi" }))).toBe(LOGO);
  });

  it("founding menampilkan logo", () => {
    expect(resolveSchoolLogo(inst({ founding: true, plan: "gratis", status: "trial" }))).toBe(LOGO);
  });

  it("trial Pro sekolah menampilkan logo", () => {
    const future = new Date(Date.now() + 86_400_000).toISOString();
    expect(resolveSchoolLogo(inst({ status: "trial", trial_ends_at: future }))).toBe(LOGO);
  });

  it("paket Gratis, Basic, dan Guru tidak menampilkan logo", () => {
    expect(resolveSchoolLogo(inst({ plan: "gratis" }))).toBeNull();
    expect(resolveSchoolLogo(inst({ plan: "basic" }))).toBeNull();
    expect(resolveSchoolLogo(inst({ plan: "guru" }))).toBeNull();
  });

  it("paket Pro yang kedaluwarsa berhenti menampilkan logo", () => {
    const past = new Date(Date.now() - 86_400_000).toISOString();
    expect(resolveSchoolLogo(inst({ plan_expires_at: past }))).toBeNull();
  });

  it("tanpa logo atau tanpa institusi -> null", () => {
    expect(resolveSchoolLogo(inst({ logo_url: null }))).toBeNull();
    expect(resolveSchoolLogo(null)).toBeNull();
    expect(resolveSchoolLogo(undefined)).toBeNull();
  });
});

describe("PLAN_LIMITS.canSchoolLogo", () => {
  it("hanya Pro dan Institusi", () => {
    expect(Object.entries(PLAN_LIMITS).filter(([, l]) => l.canSchoolLogo).map(([p]) => p).sort()).toEqual(["institusi", "pro"]);
  });
});

describe("isAllowedLogoUrl", () => {
  it("menerima URL storage publik proyek ini", () => {
    expect(isAllowedLogoUrl(LOGO, SUPABASE)).toBe(true);
  });

  it("menolak host lain, http, path lain, dan teks bukan URL", () => {
    expect(isAllowedLogoUrl("https://evil.example/storage/v1/object/public/question-images/x.png", SUPABASE)).toBe(false);
    expect(isAllowedLogoUrl(LOGO.replace("https", "http"), SUPABASE)).toBe(false);
    expect(isAllowedLogoUrl("https://abc.supabase.co/storage/v1/object/public/lain/x.png", SUPABASE)).toBe(false);
    expect(isAllowedLogoUrl("bukan url", SUPABASE)).toBe(false);
  });

  it("menolak bila URL Supabase tidak tersedia", () => {
    expect(isAllowedLogoUrl(LOGO, undefined)).toBe(false);
  });
});
