import { describe, it, expect, vi } from "vitest";

vi.mock("../upload-image", () => ({ uploadImportImage: vi.fn(async () => null) }));

// Dokumen mirip SAT INFORMATIKA: ada blok PETUNJUK PENGERJAAN (ul) sebelum soal,
// dan soal RUMPANG (cloze) dengan elipsis di TENGAH kalimat ("aspek… dalam ...").
const HTML =
  "<p><strong>PENILAIAN SUMATIF AKHIR TAHUN</strong></p>" +
  "<p>PETUNJUK PENGERJAAN</p>" +
  "<ul>" +
  "<li>Jumlah Soal : 40 butir pilihan ganda (A, B, C, D).</li>" +
  "<li>Waktu : 90 menit.</li>" +
  "<li>Cara Menjawab : Pilih satu jawaban yang paling tepat.</li>" +
  "<li>Penting : Periksa kembali jawaban sebelum waktu habis.</li>" +
  "</ul>" +
  "<p><em>Selamat Mengerjakan!</em></p>" +
  "<ol>" +
  "<li>Pak Henhen ingin mengetik dan mencetak surat undangan. Aplikasi yang paling tepat adalah?</li>" +
  "<li>Microsoft Excel</li><li>Microsoft PowerPoint</li><li>Microsoft Word</li><li>Microsoft Access</li>" +
  "<li>Tim peneliti mengukur kepuasan siswa pada dua waktu berbeda dan hasilnya identik. Hal ini menunjukkan data memenuhi aspek… dalam proses verifikasi.</li>" +
  "<li>Validitas data primer</li><li>Reliabilitas, yaitu data konsisten saat diukur ulang</li><li>Akurasi sumber data</li><li>Kelengkapan seluruh data</li>" +
  "</ol>";

vi.mock("mammoth", () => ({
  images: { imgElement: (fn: unknown) => fn },
  convertToHtml: async () => ({ value: HTML, messages: [] }),
}));

import { parseDocxBuffer } from "../docx-importer";

describe("parseDocxBuffer — soal rumpang (elipsis tengah) + buang petunjuk pengerjaan", () => {
  it("mendeteksi 2 soal; cloze tidak ter-merge & preamble instruksi tidak nyangkut ke soal 1", async () => {
    const res = await parseDocxBuffer(Buffer.from("x"));
    expect(res.error).toBeUndefined();
    const qs = res.data!;

    // Dua soal terpisah (sebelum fix, cloze ke-merge jadi 1 soal).
    expect(qs).toHaveLength(2);
    expect(qs.every((q) => q.jenis === "pilihan_ganda")).toBe(true);
    expect(qs[0].options).toHaveLength(4);
    expect(qs[1].options).toHaveLength(4);

    // Soal 1 bersih: mulai dari pertanyaan asli, bukan teks PETUNJUK PENGERJAAN.
    expect(qs[0].teks_soal.startsWith("Pak Henhen")).toBe(true);
    expect(qs[0].teks_soal).not.toMatch(/Jumlah Soal|Cara Menjawab|Penting\s*:/i);

    // Soal 2 = stem rumpang (elipsis di tengah) terdeteksi utuh.
    expect(qs[1].teks_soal).toMatch(/aspek… dalam proses verifikasi/);
  });
});
