import { describe, it, expect } from "vitest";
import { formatIdPhone, normalizeIdPhone, phoneSchema } from "@/lib/phone";
import { schoolRegistrationSchema, teacherJoinSchema, completeSchoolSchema } from "@/schemas";

describe("normalizeIdPhone", () => {
  it("menerima berbagai penulisan nomor seluler Indonesia", () => {
    expect(normalizeIdPhone("0812-3456-7890")).toBe("6281234567890");
    expect(normalizeIdPhone("+62 812 3456 7890")).toBe("6281234567890");
    expect(normalizeIdPhone("62881036391654")).toBe("62881036391654");
    expect(normalizeIdPhone("(0812) 3456 789")).toBe("628123456789");
    expect(normalizeIdPhone("81234567890")).toBe("6281234567890");
  });

  it("menolak yang bukan nomor seluler", () => {
    expect(normalizeIdPhone("")).toBeNull();
    expect(normalizeIdPhone("021-555-1234")).toBeNull(); // telepon rumah
    expect(normalizeIdPhone("0812")).toBeNull();
    expect(normalizeIdPhone("abc")).toBeNull();
    expect(normalizeIdPhone("08123456789012345")).toBeNull();
  });
});

describe("formatIdPhone", () => {
  it("menampilkan format lokal", () => {
    expect(formatIdPhone("6281234567890")).toBe("0812-3456-7890");
  });
});

describe("phoneSchema & skema pendaftaran", () => {
  it("wajib diisi dan disimpan ternormalisasi", () => {
    expect(phoneSchema.safeParse("").success).toBe(false);
    expect(phoneSchema.safeParse(null).success).toBe(false);
    expect(phoneSchema.parse(" 0812 3456 7890 ")).toBe("6281234567890");
  });

  const base = {
    school_name: "SMA Negeri 1 Contoh",
    full_name: "Siti Aminah",
    email: "siti@contoh.sch.id",
    password: "rahasia123",
    confirm_password: "rahasia123",
    agreement: "on",
  };

  it("daftar sekolah gagal tanpa nomor HP", () => {
    const r = schoolRegistrationSchema.safeParse(base);
    expect(r.success).toBe(false);
    expect(r.error?.issues[0]?.path).toEqual(["phone"]);
  });

  it("daftar sekolah lolos dengan nomor HP dan menormalkannya", () => {
    const r = schoolRegistrationSchema.safeParse({ ...base, phone: "0812-3456-7890" });
    expect(r.success && r.data.phone).toBe("6281234567890");
  });

  it("gabung undangan & lengkapi sekolah (Google) juga wajib nomor HP", () => {
    expect(teacherJoinSchema.safeParse({ ...base, token: "x".repeat(20) }).success).toBe(false);
    expect(completeSchoolSchema.safeParse({ school_name: "SMA 1", full_name: "Siti" }).success).toBe(false);
    expect(completeSchoolSchema.safeParse({ school_name: "SMA 1", full_name: "Siti", phone: "081234567890" }).success).toBe(true);
  });
});
