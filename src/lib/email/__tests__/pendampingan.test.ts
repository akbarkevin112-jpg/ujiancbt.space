import { describe, expect, it } from "vitest";
import { buildPendampinganEmail, pendampinganWaLink } from "@/lib/email/pendampingan";

const base = {
  namaPenerima: "Siti",
  namaSekolah: "SRMA 99 Contoh",
  planLabel: "Pro",
  berlakuHingga: new Date("2027-01-15T05:00:00Z"),
};

describe("buildPendampinganEmail", () => {
  it("memuat nomor pendampingan, keterangan teknis, paket, sekolah & tanggal", () => {
    const m = buildPendampinganEmail(base);
    expect(m.fromName).toBe("Kevin · ujiancbt.space");
    expect(m.subject).toContain("Pro");
    for (const body of [m.text, m.html]) {
      expect(body).toContain("0877-1800-3215");
      // Nomor teknis = nomor pendampingan → disebut sekali + keterangan.
      expect(body).toContain("Nomor yang sama juga melayani pertanyaan teknis");
      expect(body).toContain("SRMA 99 Contoh");
      expect(body).toContain("15 Januari 2027");
      expect(body).toContain("Bapak/Ibu Siti");
    }
    expect(m.html).toContain("https://wa.me/6287718003215?text=");
  });

  it("tanpa nama penerima → sapaan umum", () => {
    const m = buildPendampinganEmail({ ...base, namaPenerima: "  " });
    expect(m.text.startsWith("Halo Bapak/Ibu,")).toBe(true);
  });

  it("meng-escape HTML dari nama sekolah", () => {
    const m = buildPendampinganEmail({ ...base, namaSekolah: "<script>x</script> & Co" });
    expect(m.html).not.toContain("<script>x</script>");
    expect(m.html).toContain("&lt;script&gt;x&lt;/script&gt; &amp; Co");
  });
});

describe("pendampinganWaLink", () => {
  it("pesan pembuka menyebut nama, sekolah & paket", () => {
    const url = new URL(pendampinganWaLink(base));
    expect(url.hostname).toBe("wa.me");
    expect(url.searchParams.get("text")).toBe(
      "Halo Kak Kevin, saya Siti dari SRMA 99 Contoh. Paket Pro kami sudah aktif, mau jadwalkan pendampingan ujiancbt.space."
    );
  });
});
