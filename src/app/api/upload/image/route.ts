import { NextResponse } from "next/server";
import { createServiceClient } from "@/lib/supabase/server";
import { getActiveUser } from "@/lib/auth";

/**
 * Verifikasi "magic bytes" agar file benar-benar gambar raster (bukan sekadar
 * percaya `file.type` yang bisa dipalsukan). Sekaligus MEMBLOKIR SVG — SVG bisa
 * memuat <script>/handler (vektor XSS) dan tak punya signature biner.
 */
function detectImageType(bytes: Uint8Array): string | null {
  const b = bytes;
  if (b.length >= 8 && b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47) return "image/png";
  if (b.length >= 3 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return "image/jpeg";
  if (b.length >= 4 && b[0] === 0x47 && b[1] === 0x49 && b[2] === 0x46 && b[3] === 0x38) return "image/gif";
  if (b.length >= 2 && b[0] === 0x42 && b[1] === 0x4d) return "image/bmp";
  if (
    b.length >= 12 &&
    b[0] === 0x52 && b[1] === 0x49 && b[2] === 0x46 && b[3] === 0x46 && // RIFF
    b[8] === 0x57 && b[9] === 0x45 && b[10] === 0x42 && b[11] === 0x50 // WEBP
  ) {
    return "image/webp";
  }
  return null;
}

export async function POST(request: Request) {
  try {
    const session = await getActiveUser();
    const allowedRoles = ["admin", "teacher", "super_admin"];
    if (!session || !allowedRoles.includes(session.profile.role)) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const formData = await request.formData();
    const file = formData.get("file") as File;

    if (!file) {
      return NextResponse.json({ error: "File tidak ditemukan" }, { status: 400 });
    }

    // Validasi file type
    if (!file.type.startsWith("image/")) {
      return NextResponse.json({ error: "File harus berupa gambar" }, { status: 400 });
    }

    // Validasi size (max 2MB)
    if (file.size > 2 * 1024 * 1024) {
      return NextResponse.json({ error: "Ukuran gambar maksimal 2MB" }, { status: 400 });
    }

    // Validasi isi file (magic bytes) — jangan hanya percaya file.type.
    const bytes = new Uint8Array(await file.arrayBuffer());
    const detected = detectImageType(bytes);
    if (!detected) {
      return NextResponse.json(
        { error: "File bukan gambar yang didukung (PNG, JPG, GIF, WEBP, BMP)." },
        { status: 400 }
      );
    }

    const supabase = createServiceClient();
    const bucketName = "question-images";

    // Pastikan bucket ada (jika belum, error akan tertangani di blok upload, 
    // namun kita bisa mencoba membuatnya terlebih dahulu menggunakan service role)
    const { data: buckets } = await supabase.storage.listBuckets();
    if (!buckets?.find((b) => b.name === bucketName)) {
      await supabase.storage.createBucket(bucketName, { public: true });
    }

    const fileExt = detected.split("/")[1].replace("jpeg", "jpg");
    const fileName = `${Date.now()}-${Math.random().toString(36).substring(2, 9)}.${fileExt}`;

    const { data, error } = await supabase.storage
      .from(bucketName)
      .upload(fileName, bytes, {
        cacheControl: "3600",
        upsert: false,
        contentType: detected,
      });

    if (error) {
      console.error("Supabase Upload Error:", error);
      return NextResponse.json({ error: "Gagal mengunggah gambar ke server" }, { status: 500 });
    }

    const { data: publicUrlData } = supabase.storage
      .from(bucketName)
      .getPublicUrl(data.path);

    return NextResponse.json({ url: publicUrlData.publicUrl });
  } catch (error: any /* eslint-disable-line @typescript-eslint/no-explicit-any */) {
    console.error("Upload API Error:", error);
    return NextResponse.json({ error: "Internal Server Error" }, { status: 500 });
  }
}
