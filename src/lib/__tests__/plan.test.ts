import { describe, it, expect } from "vitest";
import { exceedsLimit, getEffectivePlan, PLAN_LIMITS, questionQuotaMessage, teacherQuotaMessage } from "@/lib/plan";

const base = {
  plan: "gratis" as const,
  status: "trial" as const,
  trial_ends_at: null as string | null,
  founding: false,
  max_concurrent_students: 50,
};

const inDays = (d: number) => new Date(Date.now() + d * 86400000).toISOString();

describe("getEffectivePlan", () => {
  it("founding → Institusi, cap dari kolom", () => {
    const p = getEffectivePlan({ ...base, founding: true, max_concurrent_students: 2000 });
    expect(p.plan).toBe("institusi");
    expect(p.limits.maxConcurrentStudents).toBe(2000);
    expect(p.isTrial).toBe(false);
  });

  it("founding → kolom di atas batas realistis dipotong ke 10.000", () => {
    const p = getEffectivePlan({ ...base, founding: true, max_concurrent_students: 100000 });
    expect(p.limits.maxConcurrentStudents).toBe(10000);
  });

  it("trial aktif → Pro dengan sisa hari (semua fitur terbuka)", () => {
    const p = getEffectivePlan({ ...base, status: "trial", trial_ends_at: inDays(2) });
    expect(p.plan).toBe("pro");
    expect(p.isTrial).toBe(true);
    expect(p.trialDaysLeft).toBeGreaterThan(0);
    expect(p.limits.maxConcurrentStudents).toBe(500);
    expect(p.limits.canShareExam).toBe(true);
    expect(p.limits.canMinigame).toBe(true);
    expect(p.limits.maxActiveExams).toBeNull();
  });

  it("trial habis → Gratis (cap 20, fitur berbayar terkunci)", () => {
    const p = getEffectivePlan({ ...base, status: "trial", trial_ends_at: inDays(-1) });
    expect(p.plan).toBe("gratis");
    expect(p.isTrial).toBe(false);
    expect(p.limits.maxConcurrentStudents).toBe(20);
    expect(p.limits.canImport).toBe(false);
    expect(p.limits.maxActiveExams).toBe(1);
    expect(p.limits.maxExamDurationHours).toBe(24);
    expect(p.limits.maxNewExamsPerWeek).toBe(1);
    expect(p.limits.canExportDocs).toBe(false);
    expect(p.limits.canRoster).toBe(false);
    expect(p.limits.canShareExam).toBe(false);
    expect(p.limits.canMinigame).toBe(false);
  });

  it("berbayar (status active) → hormati plan tersimpan (Basic: roster/ekspor ya, share/minigame tidak)", () => {
    const p = getEffectivePlan({ ...base, status: "active", plan: "basic" });
    expect(p.plan).toBe("basic");
    expect(p.limits.maxConcurrentStudents).toBe(150);
    expect(p.limits.canImport).toBe(true);
    expect(p.limits.maxActiveExams).toBeNull();
    expect(p.limits.canExportDocs).toBe(true);
    expect(p.limits.canRoster).toBe(true);
    expect(p.limits.canShareExam).toBe(false);
    expect(p.limits.canMinigame).toBe(false);
  });

  it("gratis (non-trial, non-founding) → cap 20", () => {
    const p = getEffectivePlan({ ...base, status: "canceled", plan: "gratis" });
    expect(p.plan).toBe("gratis");
    expect(p.limits.maxConcurrentStudents).toBe(20);
  });
});

describe("getEffectivePlan — masa aktif paket berbayar (plan_expires_at)", () => {
  it("active + masa aktif belum lewat → hormati plan + sisa hari", () => {
    const p = getEffectivePlan({ ...base, status: "active", plan: "pro", plan_expires_at: inDays(10) });
    expect(p.plan).toBe("pro");
    expect(p.planDaysLeft).toBeGreaterThan(0);
    expect(p.planExpiresAt).not.toBeNull();
    expect(p.limits.canShareExam).toBe(true);
  });

  it("active + masa aktif sudah lewat → turun ke Gratis (label undang perpanjang)", () => {
    const p = getEffectivePlan({ ...base, status: "active", plan: "pro", plan_expires_at: inDays(-1) });
    expect(p.plan).toBe("gratis");
    expect(p.limits.maxConcurrentStudents).toBe(20);
    expect(p.limits.canShareExam).toBe(false);
    expect(p.label.toLowerCase()).toContain("berakhir");
    expect(p.planExpiresAt).not.toBeNull();
  });

  it("active tanpa plan_expires_at → tanpa kedaluwarsa (plan tetap, planDaysLeft 0)", () => {
    const p = getEffectivePlan({ ...base, status: "active", plan: "pro" });
    expect(p.plan).toBe("pro");
    expect(p.planExpiresAt).toBeNull();
    expect(p.planDaysLeft).toBe(0);
  });

  it("founding mengabaikan plan_expires_at yang sudah lewat → tetap Institusi", () => {
    const p = getEffectivePlan({ ...base, founding: true, status: "active", plan: "pro", plan_expires_at: inDays(-30), max_concurrent_students: 100000 });
    expect(p.plan).toBe("institusi");
  });
});

describe("PLAN_LIMITS — matriks gating fitur berbayar", () => {
  it("maxActiveExams: hanya gratis dibatasi 1, sisanya tak terbatas", () => {
    expect(PLAN_LIMITS.gratis.maxActiveExams).toBe(1);
    expect(PLAN_LIMITS.basic.maxActiveExams).toBeNull();
    expect(PLAN_LIMITS.pro.maxActiveExams).toBeNull();
    expect(PLAN_LIMITS.institusi.maxActiveExams).toBeNull();
  });

  it("ekspor PDF/Word & roster: Basic ke atas", () => {
    expect(PLAN_LIMITS.gratis.canExportDocs).toBe(false);
    expect(PLAN_LIMITS.gratis.canRoster).toBe(false);
    for (const tier of ["basic", "pro", "institusi"] as const) {
      expect(PLAN_LIMITS[tier].canExportDocs).toBe(true);
      expect(PLAN_LIMITS[tier].canRoster).toBe(true);
    }
  });

  it("durasi ujian & kuota ujian baru/minggu: hanya gratis dibatasi, sisanya tak terbatas", () => {
    expect(PLAN_LIMITS.gratis.maxExamDurationHours).toBe(24);
    expect(PLAN_LIMITS.gratis.maxNewExamsPerWeek).toBe(1);
    for (const tier of ["basic", "pro", "institusi", "guru"] as const) {
      expect(PLAN_LIMITS[tier].maxExamDurationHours).toBeNull();
      expect(PLAN_LIMITS[tier].maxNewExamsPerWeek).toBeNull();
    }
  });

  it("berbagi ujian & minigame: Pro ke atas", () => {
    expect(PLAN_LIMITS.gratis.canShareExam).toBe(false);
    expect(PLAN_LIMITS.basic.canShareExam).toBe(false);
    expect(PLAN_LIMITS.pro.canShareExam).toBe(true);
    expect(PLAN_LIMITS.institusi.canShareExam).toBe(true);

    expect(PLAN_LIMITS.gratis.canMinigame).toBe(false);
    expect(PLAN_LIMITS.basic.canMinigame).toBe(false);
    expect(PLAN_LIMITS.pro.canMinigame).toBe(true);
    expect(PLAN_LIMITS.institusi.canMinigame).toBe(true);
  });
});

describe("exceedsLimit", () => {
  it("tak terbatas (null) tidak pernah melewati batas", () => {
    expect(exceedsLimit(10_000, 1, null)).toBe(false);
  });
  it("masih ada sisa → boleh; tepat penuh → tolak tambahan", () => {
    expect(exceedsLimit(4, 1, 5)).toBe(false);
    expect(exceedsLimit(5, 1, 5)).toBe(true);
  });
  it("sudah melebihi (data lama) → tetap tolak tambahan", () => {
    expect(exceedsLimit(3, 1, 1)).toBe(true);
  });
  it("menambah banyak sekaligus dihitung total", () => {
    expect(exceedsLimit(40, 10, 50)).toBe(false);
    expect(exceedsLimit(40, 11, 50)).toBe(true);
  });
});

describe("teacherQuotaMessage", () => {
  it("menyebut paket, terpakai, batas, dan jalan keluar", () => {
    const msg = teacherQuotaMessage("Basic", 5, 5);
    expect(msg).toContain("Basic");
    expect(msg).toContain("5 dari 5");
    expect(msg).toContain("Langganan");
  });
});

describe("questionQuotaMessage", () => {
  it("penuh: sebut paket & angka terpakai", () => {
    const msg = questionQuotaMessage("Gratis", 50, 50, 1);
    expect(msg).toContain("Kuota soal paket Gratis sudah penuh (50 dari 50)");
    expect(msg).toContain("Langganan");
  });
  it("tambah banyak: sebut kebutuhan & sisa (format ribuan)", () => {
    const msg = questionQuotaMessage("Basic", 990, 1000, 40);
    expect(msg).toContain("Butuh 40 soal");
    expect(msg).toContain("tinggal 10");
    expect(msg).toContain("990 dari 1.000");
  });
});

describe("questionLimit per paket", () => {
  it("Gratis 50, Basic 1.000, Pro/Institusi/Guru tak terbatas", () => {
    expect(PLAN_LIMITS.gratis.questionLimit).toBe(50);
    expect(PLAN_LIMITS.basic.questionLimit).toBe(1000);
    expect(PLAN_LIMITS.pro.questionLimit).toBeNull();
    expect(PLAN_LIMITS.institusi.questionLimit).toBeNull();
    expect(PLAN_LIMITS.guru.questionLimit).toBeNull();
  });
});
