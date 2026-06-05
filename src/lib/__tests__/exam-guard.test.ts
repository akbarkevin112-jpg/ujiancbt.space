import { describe, it, expect } from "vitest";
import { decideExamAccess, type AccessActor, type AccessExam } from "../exam-access";

// Sekolah A & B (tenant berbeda) + dua user.
const INST_A = "aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa";
const INST_B = "bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb";
const OWNER = "owner-user-id";
const OTHER = "other-user-id";

const examA: AccessExam = { created_by: OWNER, institution_id: INST_A };

const actor = (role: string, userId: string, institutionId: string | null): AccessActor => ({
  role,
  userId,
  institutionId,
});

describe("decideExamAccess — isolasi tenant (fail-closed)", () => {
  it("super_admin: boleh apa pun (lintas institusi, semua mode)", () => {
    const sa = actor("super_admin", "sa", null);
    expect(decideExamAccess(sa, examA, false, "results")).toBe(true);
    expect(decideExamAccess(sa, examA, false, "edit")).toBe(true);
    expect(decideExamAccess(sa, examA, false, "owner")).toBe(true);
  });

  it("pembuat ujian: boleh semua mode", () => {
    const a = actor("teacher", OWNER, INST_A);
    expect(decideExamAccess(a, examA, false, "results")).toBe(true);
    expect(decideExamAccess(a, examA, false, "edit")).toBe(true);
    expect(decideExamAccess(a, examA, false, "owner")).toBe(true);
  });

  it("admin SE-INSTITUSI: boleh semua mode", () => {
    const a = actor("admin", "admin-a", INST_A);
    expect(decideExamAccess(a, examA, false, "results")).toBe(true);
    expect(decideExamAccess(a, examA, false, "edit")).toBe(true);
    expect(decideExamAccess(a, examA, false, "owner")).toBe(true);
  });

  it("admin BEDA INSTITUSI: DITOLAK (inti kebocoran tenant)", () => {
    const a = actor("admin", "admin-b", INST_B);
    expect(decideExamAccess(a, examA, false, "results")).toBe(false);
    expect(decideExamAccess(a, examA, false, "edit")).toBe(false);
    expect(decideExamAccess(a, examA, false, "owner")).toBe(false);
  });

  it("admin tanpa institutionId: DITOLAK", () => {
    const a = actor("admin", "admin-x", null);
    expect(decideExamAccess(a, examA, false, "results")).toBe(false);
    expect(decideExamAccess(a, examA, false, "owner")).toBe(false);
  });

  it("admin: institution_id ujian null -> DITOLAK (tak cocok null)", () => {
    const a = actor("admin", "admin-a", INST_A);
    const orphan: AccessExam = { created_by: OWNER, institution_id: null };
    expect(decideExamAccess(a, orphan, false, "results")).toBe(false);
    expect(decideExamAccess(a, orphan, false, "owner")).toBe(false);
  });

  it("guru lain dgn GRANT (rekap/edit): boleh 'results'/'edit', DITOLAK 'owner'", () => {
    const a = actor("teacher", OTHER, INST_A);
    // hasGrant = grant yang sesuai mode (dihitung pemanggil).
    expect(decideExamAccess(a, examA, true, "results")).toBe(true);
    expect(decideExamAccess(a, examA, true, "edit")).toBe(true);
    expect(decideExamAccess(a, examA, true, "owner")).toBe(false);
  });

  it("guru lain TANPA grant: DITOLAK semua mode", () => {
    const a = actor("teacher", OTHER, INST_A);
    expect(decideExamAccess(a, examA, false, "results")).toBe(false);
    expect(decideExamAccess(a, examA, false, "edit")).toBe(false);
    expect(decideExamAccess(a, examA, false, "owner")).toBe(false);
  });

  it("guru lain punya grant REKAP saja: 'edit' DITOLAK (pemanggil kirim hasGrant=false utk edit)", () => {
    // Guru hanya di-grant rekap → utk mode 'edit' pemanggil menghitung hasGrant=false.
    const a = actor("teacher", OTHER, INST_A);
    expect(decideExamAccess(a, examA, false, "edit")).toBe(false);
  });

  it("guru lain beda institusi + grant: 'results' tetap boleh (grant lintas izin), 'owner' ditolak", () => {
    // Grant diberikan eksplisit oleh pemilik/admin → akses rekap sah walau beda institusi.
    const a = actor("teacher", OTHER, INST_B);
    expect(decideExamAccess(a, examA, true, "results")).toBe(true);
    expect(decideExamAccess(a, examA, true, "owner")).toBe(false);
  });

  it("role tak dikenal: DITOLAK", () => {
    const a = actor("hacker", OTHER, INST_A);
    expect(decideExamAccess(a, examA, true, "results")).toBe(false);
    expect(decideExamAccess(a, examA, true, "edit")).toBe(false);
    expect(decideExamAccess(a, examA, true, "owner")).toBe(false);
  });

  it("actor/exam null: DITOLAK", () => {
    expect(decideExamAccess(null, examA, true, "results")).toBe(false);
    expect(decideExamAccess(actor("admin", "x", INST_A), null, true, "results")).toBe(false);
    expect(decideExamAccess(undefined, undefined, true, "owner")).toBe(false);
  });
});
