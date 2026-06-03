import { describe, it, expect, vi } from "vitest";

vi.mock("../upload-image", () => ({ uploadImportImage: vi.fn(async () => null) }));

// HTML mirip dokumen nyata: auto-numbering (semua <li>), ada angka tabel & blok
// KUNCI JAWABAN di akhir (yang dulu salah dibaca literal jadi banyak essay).
const HTML =
  "<p><strong>PENILAIAN SUMATIF</strong></p>" +
  "<ol>" +
  "<li>Istilah ekonomi berasal dari bahasa Yunani, apa artinya?</li>" +
  "<li>Aturan kekuasaan</li><li>Manajemen rumah tangga</li><li>Hukum alam pasar</li><li>Tata cara berdagang</li><li>Pengelolaan ladang</li>" +
  "<li>Kelemahan utama sistem barter yang menimbulkan ketidakadilan adalah?</li>" +
  "<li>Harus ada izin penguasa</li><li>Tidak ada satuan ukur jelas</li><li>Barang cepat kedaluwarsa</li><li>Manusia jadi malas</li><li>Barang selalu melimpah</li>" +
  "</ol>" +
  "<p>10.000</p><p>2</p><p>10</p>" +
  "<p>KUNCI JAWABAN</p><p>1. b</p><p>2. b</p>";

vi.mock("mammoth", () => ({
  images: { imgElement: (fn: unknown) => fn },
  convertToHtml: async () => ({ value: HTML, messages: [] }),
}));

import { parseDocxBuffer } from "../docx-importer";

describe("parseDocxBuffer — pilih strategi struktural utk auto-numbering", () => {
  it("hasil pilihan ganda (bukan essay sampah dari blok kunci/tabel)", async () => {
    const res = await parseDocxBuffer(Buffer.from("x"));
    expect(res.error).toBeUndefined();
    const qs = res.data!;
    expect(qs).toHaveLength(2);
    expect(qs.every((q) => q.jenis === "pilihan_ganda")).toBe(true);
    expect(qs[0].options).toHaveLength(5);
    expect(qs[0].kunci).toBe("B");
    expect(qs[1].kunci).toBe("B");
    // tidak ada soal "essay" sampah dari angka tabel / blok kunci
    expect(qs.some((q) => q.jenis === "essay")).toBe(false);
  });
});
