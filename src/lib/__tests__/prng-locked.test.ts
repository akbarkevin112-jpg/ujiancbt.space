import { describe, it, expect } from "vitest";
import { blockSeededShuffle, lockedBlockSeededShuffle } from "@/lib/prng";

type Q = { id: string; linked?: boolean; locked?: boolean };

const isLinked = (q: Q) => Boolean(q.linked);
const isLocked = (q: Q) => Boolean(q.locked);
const ids = (list: Q[]) => list.map((q) => q.id);

function makeQuestions(n: number, extra: Record<number, Partial<Q>> = {}): Q[] {
  return Array.from({ length: n }, (_, i) => ({ id: `q${i + 1}`, ...extra[i + 1] }));
}

const SEEDS = Array.from({ length: 60 }, (_, i) => `sesi-${i}`);

describe("lockedBlockSeededShuffle", () => {
  it("tanpa soal terkunci, hasil identik dengan blockSeededShuffle", () => {
    const qs = makeQuestions(20, { 5: { linked: true }, 6: { linked: true } });
    for (const seed of SEEDS) {
      expect(ids(lockedBlockSeededShuffle(qs, isLinked, isLocked, seed))).toEqual(
        ids(blockSeededShuffle(qs, isLinked, seed))
      );
    }
  });

  it("soal terkunci tetap di nomor aslinya, semua soal tetap ada sekali", () => {
    // Esai 41-45 dikunci di akhir, plus satu soal terkunci di tengah.
    const extra: Record<number, Partial<Q>> = { 20: { locked: true } };
    for (let n = 41; n <= 45; n++) extra[n] = { locked: true };
    const qs = makeQuestions(45, extra);

    for (const seed of SEEDS) {
      const out = lockedBlockSeededShuffle(qs, isLinked, isLocked, seed);
      expect(out).toHaveLength(45);
      expect(new Set(ids(out)).size).toBe(45);
      expect(out[19].id).toBe("q20");
      for (let n = 41; n <= 45; n++) expect(out[n - 1].id).toBe(`q${n}`);
    }
  });

  it("soal yang tidak dikunci tetap teracak (bisa pindah melewati soal terkunci)", () => {
    const qs = makeQuestions(30, { 15: { locked: true } });
    const crossed = SEEDS.some((seed) => {
      const out = ids(lockedBlockSeededShuffle(qs, isLinked, isLocked, seed));
      // q1 berasal dari sebelum no. 15 — cukup sekali saja muncul sesudahnya.
      return out.indexOf("q1") > 14;
    });
    expect(crossed).toBe(true);
  });

  it("blok soal berantai tidak terpecah", () => {
    // q4-q6 satu blok (q5, q6 terikat), q10-q11 satu blok; q8 terkunci.
    const qs = makeQuestions(16, {
      5: { linked: true },
      6: { linked: true },
      8: { locked: true },
      11: { linked: true },
    });
    for (const seed of SEEDS) {
      const out = ids(lockedBlockSeededShuffle(qs, isLinked, isLocked, seed));
      const i4 = out.indexOf("q4");
      expect(out.slice(i4, i4 + 3)).toEqual(["q4", "q5", "q6"]);
      const i10 = out.indexOf("q10");
      expect(out.slice(i10, i10 + 2)).toEqual(["q10", "q11"]);
      expect(out[7]).toBe("q8");
    }
  });

  it("satu soal terkunci di dalam blok mengunci seluruh blok", () => {
    const qs = makeQuestions(12, { 3: { linked: true }, 4: { linked: true, locked: true } });
    for (const seed of SEEDS) {
      const out = ids(lockedBlockSeededShuffle(qs, isLinked, isLocked, seed));
      expect(out.slice(1, 4)).toEqual(["q2", "q3", "q4"]);
    }
  });

  it("deterministik untuk seed yang sama", () => {
    const qs = makeQuestions(25, { 3: { locked: true }, 10: { linked: true }, 18: { locked: true } });
    const a = ids(lockedBlockSeededShuffle(qs, isLinked, isLocked, "sesi-x"));
    const b = ids(lockedBlockSeededShuffle(qs, isLinked, isLocked, "sesi-x"));
    expect(a).toEqual(b);
  });

  it("blok besar yang tak muat di celah tetap utuh (jalur cadangan)", () => {
    // Celah: [1..3] lalu q4 terkunci, lalu [5..6]. Blok q1-q3 (3 soal) hanya
    // muat di celah pertama; blok q5-q6 hanya muat di celah kedua.
    const qs = makeQuestions(6, { 2: { linked: true }, 3: { linked: true }, 4: { locked: true }, 6: { linked: true } });
    for (const seed of SEEDS) {
      const out = ids(lockedBlockSeededShuffle(qs, isLinked, isLocked, seed));
      expect(out).toEqual(["q1", "q2", "q3", "q4", "q5", "q6"]);
    }
  });
});
