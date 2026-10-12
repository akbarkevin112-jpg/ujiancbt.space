import { describe, it, expect } from "vitest";
import { isSebUserAgent } from "@/lib/seb";

describe("isSebUserAgent", () => {
  it("mengenali user-agent SEB Windows, macOS, dan iOS", () => {
    expect(
      isSebUserAgent(
        "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/128.0.0.0 Safari/537.36 SEB/3.10.1 (x64)"
      )
    ).toBe(true);
    expect(
      isSebUserAgent("Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Safari/605.1.15 SEB/3.4")
    ).toBe(true);
    expect(isSebUserAgent("Mozilla/5.0 (iPad; CPU OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 SEB/3.4")).toBe(true);
  });

  it("browser biasa bukan SEB", () => {
    expect(
      isSebUserAgent("Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/128.0.0.0 Safari/537.36 Edg/128.0.0.0")
    ).toBe(false);
    expect(isSebUserAgent("Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/128.0.0.0 Mobile Safari/537.36")).toBe(false);
  });

  it("kosong / null -> bukan SEB", () => {
    expect(isSebUserAgent(null)).toBe(false);
    expect(isSebUserAgent(undefined)).toBe(false);
    expect(isSebUserAgent("")).toBe(false);
  });
});
