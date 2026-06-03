import { createServiceClient } from "@/lib/supabase/server";

const BUCKET = "question-images";
const MAX_BYTES = 5 * 1024 * 1024; // 5 MB

function extFor(contentType: string): string {
  const ct = (contentType || "").toLowerCase();
  if (ct.includes("png")) return "png";
  if (ct.includes("jpeg") || ct.includes("jpg")) return "jpg";
  if (ct.includes("gif")) return "gif";
  if (ct.includes("webp")) return "webp";
  if (ct.includes("bmp")) return "bmp";
  if (ct.includes("svg")) return "svg";
  if (ct.includes("tiff")) return "tiff";
  return "bin";
}

let bucketEnsured = false;

/**
 * Upload gambar hasil ekstraksi dokumen ke bucket publik `question-images`.
 * Mengembalikan URL publik, atau `null` bila gagal/kebesaran (soal/opsi lalu
 * tetap tersimpan tanpa gambar — divalidasi terpisah).
 */
export async function uploadImportImage(
  buffer: Buffer,
  contentType: string
): Promise<string | null> {
  if (!buffer || buffer.length === 0 || buffer.length > MAX_BYTES) return null;

  const supabase = createServiceClient();

  if (!bucketEnsured) {
    try {
      const { data: buckets } = await supabase.storage.listBuckets();
      if (!buckets?.find((b) => b.name === BUCKET)) {
        await supabase.storage.createBucket(BUCKET, { public: true });
      }
    } catch {
      // Abaikan; upload di bawah akan melaporkan error sebenarnya bila bucket bermasalah.
    }
    bucketEnsured = true;
  }

  const name = `import-${Date.now()}-${Math.random().toString(36).slice(2, 9)}.${extFor(contentType)}`;

  const { data, error } = await supabase.storage.from(BUCKET).upload(name, buffer, {
    contentType: contentType || "application/octet-stream",
    cacheControl: "3600",
    upsert: false,
  });

  if (error || !data) {
    console.error("Upload gambar import gagal:", error);
    return null;
  }

  const { data: pub } = supabase.storage.from(BUCKET).getPublicUrl(data.path);
  return pub.publicUrl;
}
