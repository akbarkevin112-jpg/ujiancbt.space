import { describe, it, expect } from "vitest";
import { parseFormula, molarMass } from "../atomic-masses";

describe("parseFormula", () => {
  it("rumus sederhana", () => {
    expect(parseFormula("H2O")?.counts).toEqual({ H: 2, O: 1 });
    expect(parseFormula("CO2")?.counts).toEqual({ C: 1, O: 2 });
    expect(parseFormula("NaCl")?.counts).toEqual({ Na: 1, Cl: 1 });
  });

  it("tanda kurung + pengali", () => {
    expect(parseFormula("Ca(OH)2")?.counts).toEqual({ Ca: 1, O: 2, H: 2 });
    expect(parseFormula("Fe2(SO4)3")?.counts).toEqual({ Fe: 2, S: 3, O: 12 });
  });

  it("unsur berulang dijumlahkan", () => {
    expect(parseFormula("CH3COOH")?.counts).toEqual({ C: 2, H: 4, O: 2 });
  });

  it("unsur tak dikenal ditandai", () => {
    const r = parseFormula("Xx2O");
    expect(r?.unknown).toContain("Xx");
  });

  it("format tidak valid -> null", () => {
    expect(parseFormula("")).toBeNull();
    expect(parseFormula("(H2O")).toBeNull();
    expect(parseFormula("H2O)")).toBeNull();
    expect(parseFormula("123")).toBeNull();
    expect(parseFormula("h2o")).toBeNull(); // harus diawali huruf besar
  });
});

describe("molarMass", () => {
  it("menghitung Mr", () => {
    expect(molarMass({ H: 2, O: 1 })).toBeCloseTo(18.015, 2);
    expect(molarMass({ Na: 1, Cl: 1 })).toBeCloseTo(58.44, 2);
    expect(molarMass(parseFormula("H2SO4")!.counts)).toBeCloseTo(98.07, 1);
  });
});
