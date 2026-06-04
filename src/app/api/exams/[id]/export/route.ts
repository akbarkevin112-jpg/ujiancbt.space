import { NextResponse } from "next/server";
import { getExamResults } from "@/app/actions/results";
import { getActiveUser } from "@/lib/auth";
import { generateExamExcelBuffer } from "@/lib/services/excel-service";

function sanitizeFilename(name: string) {
  return name.replace(/[^a-z0-9_-]/gi, "_").toLowerCase();
}

export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const { searchParams } = new URL(request.url);
    const format = searchParams.get("format") || "xlsx";

    if (format !== "csv" && format !== "xlsx") {
      return NextResponse.json(
        { error: "Format tidak didukung. Gunakan 'csv' atau 'xlsx'." },
        { status: 400 }
      );
    }

    // 1. Ambil Data Hasil Ujian via server action
    const result = await getExamResults(id);
    if (result.error || !result.data) {
      return NextResponse.json(
        { error: result.error ?? "Data tidak ditemukan" },
        { status: 403 }
      );
    }

    const { exam, results } = result.data;
    if (exam.tipe_ujian === "external") {
      return NextResponse.json(
        { error: "Export tidak tersedia untuk tipe ujian eksternal." },
        { status: 400 }
      );
    }

    // 2. Buat file Excel/CSV menggunakan Service Khusus
    const session = await getActiveUser();
    const exportedBy = session?.profile.full_name ?? undefined;
    const fileBuffer = await generateExamExcelBuffer(exam, results, format as "csv" | "xlsx", exportedBy);

    // 3. Konfigurasi Response
    let contentType = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";
    let extension = "xlsx";
    
    if (format === "csv") {
      contentType = "text/csv; charset=utf-8";
      extension = "csv";
    }

    const dateStr = new Date().toISOString().split("T")[0]; // YYYY-MM-DD
    const safeMapel = sanitizeFilename(exam.mapel);
    const filename = `hasil-ujian-${safeMapel}-${dateStr}`;

    return new NextResponse(fileBuffer as any /* eslint-disable-line @typescript-eslint/no-explicit-any */, {
      status: 200,
      headers: {
        "Content-Type": contentType,
        "Content-Disposition": `attachment; filename="${filename}.${extension}"`,
        "Cache-Control": "no-cache, no-store, must-revalidate",
        Pragma: "no-cache",
        Expires: "0",
      },
    });
  } catch (err: any /* eslint-disable-line @typescript-eslint/no-explicit-any */) {
    console.error("Export Error:", err);
    return NextResponse.json(
      { error: "Terjadi kesalahan internal saat mengekspor data" },
      { status: 500 }
    );
  }
}
