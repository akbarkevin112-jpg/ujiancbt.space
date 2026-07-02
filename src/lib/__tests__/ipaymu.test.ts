import { describe, it, expect } from "vitest";
import crypto from "node:crypto";
import { signRequest, signCallback } from "@/lib/ipaymu";

// Vektor referensi dihitung independen mengikuti dokumentasi iPaymu, jadi tes ini
// menjaga formula signing tidak berubah tak sengaja.
function expectedRequestSig(va: string, apiKey: string, rawBody: string): string {
  const bodyHash = crypto.createHash("sha256").update(rawBody).digest("hex").toLowerCase();
  const stringToSign = `POST:${va}:${bodyHash}:${apiKey}`;
  return crypto.createHmac("sha256", apiKey).update(stringToSign).digest("hex");
}

describe("iPaymu signRequest", () => {
  const va = "1179000899";
  const apiKey = "QbGcoO0Qds9sQFDmY0MWg1Tq.xtuh1";
  const body = JSON.stringify({ amount: 150000, referenceId: "INV-1", paymentMethod: "qris" });

  it("mengikuti formula POST:{va}:sha256(body):{apiKey} + HMAC apiKey", () => {
    expect(signRequest(va, apiKey, body)).toBe(expectedRequestSig(va, apiKey, body));
  });

  it("deterministik & berubah bila body berubah", () => {
    const a = signRequest(va, apiKey, body);
    const b = signRequest(va, apiKey, body);
    const c = signRequest(va, apiKey, JSON.stringify({ amount: 150001 }));
    expect(a).toBe(b);
    expect(a).not.toBe(c);
    expect(a).toMatch(/^[0-9a-f]{64}$/); // hex sha256/hmac
  });

  it("signature request (apiKey) BEDA dari signature callback (VA)", () => {
    // Beda secret → beda hasil; mencegah tertukar API_KEY vs VA.
    expect(signRequest(va, apiKey, body)).not.toBe(signCallback(va, body));
    expect(signCallback(va, body)).toBe(crypto.createHmac("sha256", va).update(body).digest("hex"));
  });
});
