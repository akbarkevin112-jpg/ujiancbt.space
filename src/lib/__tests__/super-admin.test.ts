import { describe, it, expect, afterEach } from "vitest";
import { isEmailSuperAdmin, isSuperAdmin } from "../super-admin";

const ALLOWED = "akbarkevin112@gmail.com";

afterEach(() => {
  delete process.env.SUPER_ADMIN_EMAILS;
});

describe("super-admin allowlist (default)", () => {
  it("email default diizinkan (case-insensitive + trim)", () => {
    expect(isEmailSuperAdmin(ALLOWED)).toBe(true);
    expect(isEmailSuperAdmin("AkbarKevin112@Gmail.com")).toBe(true);
    expect(isEmailSuperAdmin("  akbarkevin112@gmail.com  ")).toBe(true);
  });

  it("email lain DITOLAK", () => {
    expect(isEmailSuperAdmin("orang.lain@gmail.com")).toBe(false);
    expect(isEmailSuperAdmin("admin@sekolah.sch.id")).toBe(false);
  });

  it("null/kosong DITOLAK", () => {
    expect(isEmailSuperAdmin(null)).toBe(false);
    expect(isEmailSuperAdmin(undefined)).toBe(false);
    expect(isEmailSuperAdmin("")).toBe(false);
  });
});

describe("super-admin allowlist (override via env)", () => {
  it("memakai SUPER_ADMIN_EMAILS bila diset (dipisah koma)", () => {
    process.env.SUPER_ADMIN_EMAILS = "boss@x.com, admin2@y.com";
    expect(isEmailSuperAdmin("boss@x.com")).toBe(true);
    expect(isEmailSuperAdmin("admin2@y.com")).toBe(true);
    // default tak lagi berlaku saat env diset
    expect(isEmailSuperAdmin(ALLOWED)).toBe(false);
  });
});

describe("isSuperAdmin — role + email (fail-closed)", () => {
  const sess = (role: string, email: string | null) => ({ user: { email }, profile: { role } });

  it("role super_admin + email allowlist -> SAH", () => {
    expect(isSuperAdmin(sess("super_admin", ALLOWED))).toBe(true);
  });

  it("role super_admin tapi email TAK di-allowlist -> DITOLAK (inti pengaman)", () => {
    expect(isSuperAdmin(sess("super_admin", "penyusup@gmail.com"))).toBe(false);
    expect(isSuperAdmin(sess("super_admin", null))).toBe(false);
  });

  it("email allowlist tapi role bukan super_admin -> DITOLAK", () => {
    expect(isSuperAdmin(sess("admin", ALLOWED))).toBe(false);
    expect(isSuperAdmin(sess("teacher", ALLOWED))).toBe(false);
  });

  it("session null -> DITOLAK", () => {
    expect(isSuperAdmin(null)).toBe(false);
    expect(isSuperAdmin(undefined)).toBe(false);
  });
});
