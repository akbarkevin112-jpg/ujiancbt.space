import { NextResponse } from "next/server";
import { createServiceClient } from "@/lib/supabase/server";
import { getActiveUser } from "@/lib/auth";
import { detectImageType } from "@/lib/image-type";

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
