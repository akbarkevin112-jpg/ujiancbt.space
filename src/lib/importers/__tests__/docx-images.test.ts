import { describe, it, expect, vi } from "vitest";

// Mock upload: kembalikan URL berbeda per contentType. (vi.hoisted agar tersedia
// saat factory mock dijalankan — vi.mock di-hoist ke atas file.)
const uploadMock = vi.hoisted(() =>
  vi.fn(async (_buf: Buffer, ct: string) =>
    ct.includes("png") ? "https://cdn.test/a.png" : "https://cdn.test/b.jpg"
  )
);
vi.mock("../upload-image", () => ({ uploadImportImage: uploadMock }));

// Mock mammoth: panggil convertImage utk 2 gambar (png, jpeg) lalu balas HTML bermark.
vi.mock("mammoth", () => ({
  images: { imgElement: (fn: unknown) => fn },
  convertToHtml: async (
    _input: unknown,
    options: { convertImage: (img: { readAsBuffer: () => Promise<Buffer>; contentType: string }) => Promise<unknown> }
  ) => {
    const fake = (ct: string) => ({ readAsBuffer: async () => Buffer.from("x"), contentType: ct });
    await options.convertImage(fake("image/png")); // idx 0 -> soal
    await options.convertImage(fake("image/jpeg")); // idx 1 -> opsi A
    return {
      value: "<p>1. Soal bergambar</p><p>[[IMG:0]]</p><p>A. [[IMG:1]]</p><p>B. Pilihan teks</p><p>Kunci: A</p>",
      messages: [],
    };
  },
}));

import { parseDocxBuffer } from "../docx-importer";

describe("parseDocxBuffer — ekstraksi gambar", () => {
  it("mengupload gambar & menempel URL ke soal dan opsi yang benar", async () => {
    const res = await parseDocxBuffer(Buffer.from("dummy"));
    expect(res.error).toBeUndefined();
    const q = res.data![0];

    expect(q.gambar).toBe("https://cdn.test/a.png");
    expect(q.gambarRef).toBeUndefined();

    const optA = q.options.find((o) => o.key === "A");
    expect(optA?.gambar).toBe("https://cdn.test/b.jpg");
    expect(optA?.teks).toBe("");
    expect(q.options.find((o) => o.key === "B")?.teks).toBe("Pilihan teks");

    expect(uploadMock).toHaveBeenCalledTimes(2);
  });
});
