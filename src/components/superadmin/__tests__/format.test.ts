import { describe, it, expect } from "vitest";
import { eventLabel, eventTone, relativeTime, planBadgeVariant } from "../format";

describe("eventLabel", () => {
  it("memetakan event yang dikenal ke label Indonesia", () => {
    expect(eventLabel("institution_plan_changed")).toBe("Paket sekolah diubah");
    expect(eventLabel("institution_deleted")).toBe("Sekolah dihapus");
    expect(eventLabel("seb_quit_code_generated")).toBe("Kode keluar SEB dibuat");
  });

  it("humanize event yang tak dikenal", () => {
    expect(eventLabel("some_custom_event")).toBe("Some Custom Event");
  });
});

describe("eventTone", () => {
  it("memberi tone sesuai jenis aksi", () => {
    expect(eventTone("institution_deleted")).toBe("danger");
    expect(eventTone("exam_access_revoked")).toBe("danger");
    expect(eventTone("institution_status_changed")).toBe("info");
    expect(eventTone("institution_trial_extended")).toBe("success");
    expect(eventTone("exam_access_granted")).toBe("success");
    expect(eventTone("unknown")).toBe("neutral");
  });
});

describe("relativeTime", () => {
  it("mengembalikan 'baru saja' untuk waktu < 1 menit", () => {
    expect(relativeTime(new Date().toISOString())).toBe("baru saja");
  });

  it("menghitung menit/jam/hari", () => {
    const now = Date.now();
    expect(relativeTime(new Date(now - 5 * 60000).toISOString())).toBe("5 menit lalu");
    expect(relativeTime(new Date(now - 3 * 3600000).toISOString())).toBe("3 jam lalu");
    expect(relativeTime(new Date(now - 2 * 86400000).toISOString())).toBe("2 hari lalu");
  });

  it("aman untuk input tak valid", () => {
    expect(relativeTime("bukan-tanggal")).toBe("—");
  });
});

describe("planBadgeVariant", () => {
  it("memetakan paket ke variant badge", () => {
    expect(planBadgeVariant("institusi")).toBe("purple");
    expect(planBadgeVariant("pro")).toBe("success");
    expect(planBadgeVariant("basic")).toBe("info");
    expect(planBadgeVariant("gratis")).toBe("neutral");
    expect(planBadgeVariant("apapun")).toBe("neutral");
  });
});
