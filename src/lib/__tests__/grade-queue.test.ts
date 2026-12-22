import { describe, expect, it } from "vitest";
import { buildGradeQueue } from "@/components/monitor/GradeQueue";
import type { StudentResult } from "@/app/actions/results";

function r(nama: string, kelas: string, status: StudentResult["status"], pending: boolean): StudentResult {
  return {
    session_id: nama, nama, kelas, status, waktu_login: "", waktu_selesai: null, durasi_menit: null,
    score: null, benar: 0, salah: 0, kosong: 0, has_pending_essay: pending, infraction_count: 0, details: [],
  };
}

describe("buildGradeQueue", () => {
  it("memisahkan yang menunggu koreksi dan yang sudah dinilai, urut kelas lalu nama", () => {
    const { pending, done } = buildGradeQueue([
      r("Gita", "XI IPS 2", "submitted", true),
      r("Citra", "XI IPS 2", "submitted", true),
      r("Hana", "XI IPS 1", "time_expired", true),
      r("Bima", "XI IPS 10", "submitted", false),
      r("Aisyah", "XI IPS 2", "exit_verified", false),
    ]);
    expect(pending.map((s) => s.nama)).toEqual(["Hana", "Citra", "Gita"]);
    expect(done.map((s) => s.nama)).toEqual(["Aisyah", "Bima"]);
  });

  it("siswa yang belum selesai tidak masuk daftar sudah dinilai", () => {
    const { pending, done } = buildGradeQueue([r("Dimas", "XI IPS 1", "in_progress", false), r("Putri", "XI IPS 1", "login", false)]);
    expect(pending).toEqual([]);
    expect(done).toEqual([]);
  });
});
