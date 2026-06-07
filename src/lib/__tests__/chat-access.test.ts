import { describe, it, expect } from "vitest";
import { chatAccessAllowed } from "../chat-access";

const A = (institutionId: string | null = "i1") => ({ role: "admin" as const, institutionId });
const G = (institutionId: string | null = "i1") => ({ role: "teacher" as const, institutionId });
const SU = { role: "super_admin" as const, institutionId: null };

describe("chatAccessAllowed", () => {
  it("admin → super admin: boleh", () => {
    expect(chatAccessAllowed(A(), SU)).toBe(true);
  });
  it("guru → super admin: DITOLAK", () => {
    expect(chatAccessAllowed(G(), SU)).toBe(false);
  });
  it("admin ↔ guru sekolah sama: boleh", () => {
    expect(chatAccessAllowed(A("i1"), G("i1"))).toBe(true);
    expect(chatAccessAllowed(G("i1"), A("i1"))).toBe(true);
  });
  it("admin → guru sekolah BEDA: ditolak", () => {
    expect(chatAccessAllowed(A("i1"), G("i2"))).toBe(false);
  });
  it("guru → guru: ditolak", () => {
    expect(chatAccessAllowed(G("i1"), G("i1"))).toBe(false);
  });
  it("admin → admin sekolah sama: boleh", () => {
    expect(chatAccessAllowed(A("i1"), A("i1"))).toBe(true);
  });
  it("super admin → siapa saja: boleh", () => {
    expect(chatAccessAllowed(SU, A())).toBe(true);
    expect(chatAccessAllowed(SU, G())).toBe(true);
  });
  it("guru tanpa institusi: ditolak", () => {
    expect(chatAccessAllowed(G(null), A(null))).toBe(false);
  });
});
