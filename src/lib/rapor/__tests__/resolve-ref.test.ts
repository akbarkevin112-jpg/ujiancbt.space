import { describe, it, expect } from "vitest";
import { resolveRefId } from "../resolve-ref";
import { PENILAIAN_BY_KEY } from "../penilaian-config";

describe("resolveRefId — terima ID numerik atau nama", () => {
  const nameToId = new Map([["pramuka", 1], ["sepakbola", 2], ["taekwondo", 24]]);

  it("ambil ID numerik dari kandidat terisi pertama", () => {
    expect(resolveRefId(["", "20"], nameToId)).toBe(20); // kolom alias berisi id
    expect(resolveRefId(["2"], nameToId)).toBe(2);
  });

  it("cocokkan via NAMA (case-insensitive, trim) bila bukan angka", () => {
    expect(resolveRefId(["Pramuka"], nameToId)).toBe(1);
    expect(resolveRefId(["  TAEKWONDO "], nameToId)).toBe(24);
  });

  it("lewati kandidat kosong/null, ambil yang valid", () => {
    expect(resolveRefId([null, "", "  ", "Sepakbola"], nameToId)).toBe(2);
  });

  it("null bila tak ada yang cocok", () => {
    expect(resolveRefId([null, "", "Renang"], nameToId)).toBeNull();
    expect(resolveRefId([], nameToId)).toBeNull();
  });
});

describe("alias kolom kategori rows", () => {
  it("ekskul menerima 'jenis_ekskul' (file user) sbg alias id", () => {
    expect(PENILAIAN_BY_KEY.ekskul.idAliases).toContain("jenis_ekskul");
  });
  it("kokuri & prestasi punya alias id", () => {
    expect((PENILAIAN_BY_KEY.kokuri.idAliases ?? []).length).toBeGreaterThan(0);
    expect((PENILAIAN_BY_KEY.prestasi.idAliases ?? []).length).toBeGreaterThan(0);
  });
});
