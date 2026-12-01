import { NextResponse } from "next/server";
import { getExamResults } from "@/app/actions/results";
import { getActiveUser } from "@/lib/auth";
import { getLimitsFor } from "@/lib/entitlements";
import { generateExamExcelBuffer } from "@/lib/services/excel-service";
import { buildReportModel } from "@/lib/services/report-model";
import { loadRosterForExport } from "@/lib/services/roster-export";
import { parseStudentOrderMode } from "@/lib/student-order";

function sanitizeFilename(name: string) {
  return name.replace(/[^a-z0-9_-]/gi, "_").toLowerCase();
}

const FORMATS: Record<string, { contentType: string; ext: string }> = {
  csv: { contentType: "text/csv; charset=utf-8", ext: "csv" },
  xlsx: { contentType: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", ext: "xlsx" },
  pdf: { contentType: "application/pdf", ext: "pdf" },
  docx: { contentType: "application/vnd.openxmlformats-officedocument.wordprocessingml.document", ext: "docx" },
};

export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const { searchParams } = new URL(request.url);
    const format = (searchParams.get("format") || "xlsx").toLowerCase();

    const meta = FORMATS[format];
    if (!meta) {
      return NextResponse.json(
        { error: "Format tidak didukung. Gunakan csv, xlsx, pdf, atau docx." },
        { status: 400 }
      );
    }

    // 1. Ambil data hasil ujian (di balik gerbang akses getExamResults).
    // Teks jawaban esai hanya dimuat untuk Excel (sheet "Jawaban Esai").
    const result = await getExamResults(id, { includeAnswerText: format === "xlsx" });
    if (result.error || !result.data) {
      return NextResponse.json({ error: result.error ?? "Data tidak ditemukan" }, { status: 403 });
    }

    const { exam, results } = result.data;
    if (exam.tipe_ujian === "external") {
      return NextResponse.json(
        { error: "Export tidak tersedia untuk tipe ujian eksternal." },
        { status: 400 }
      );
    }

    // Gating paket: PDF & Word hanya untuk paket berbayar. CSV/Excel tetap
    // tersedia untuk semua paket sebagai jaring aman.
    if (format === "pdf" || format === "docx") {
      const limits = await getLimitsFor(exam.institution_id);
      if (!limits.canExportDocs) {
        return NextResponse.json(
          { error: "Ekspor PDF & Word hanya tersedia di paket Basic ke atas. Gunakan Excel/CSV, atau upgrade paket." },
          { status: 403 }
        );
      }
    }

    const session = await getActiveUser();
    const exportedBy = session?.profile.full_name ?? undefined;

    // Urutan siswa: nomor absen (default, dari Roster) / nama A–Z / nilai tertinggi.
    const order = {
      mode: parseStudentOrderMode(searchParams.get("urut")),
      roster: await loadRosterForExport(exam.institution_id),
    };

    // 2. Hasilkan file sesuai format.
    let fileBuffer: Buffer;
    if (format === "csv" || format === "xlsx") {
      fileBuffer = await generateExamExcelBuffer(exam, results, format, exportedBy, order);
    } else {
      const model = await buildReportModel(exam, results, exportedBy, order);
      if (format === "pdf") {
        const { generateExamPdfBuffer } = await import("@/lib/services/pdf-service");
        fileBuffer = await generateExamPdfBuffer(model, { includeSignature: true });
      } else {
        const { generateExamWordBuffer } = await import("@/lib/services/docx-service");
        fileBuffer = await generateExamWordBuffer(model, { includeSignature: true });
      }
    }

    const dateStr = new Date().toISOString().split("T")[0];
    const filename = `hasil-ujian-${sanitizeFilename(exam.mapel)}-${dateStr}.${meta.ext}`;

    return new NextResponse(fileBuffer as unknown as BodyInit, {
      status: 200,
      headers: {
        "Content-Type": meta.contentType,
        "Content-Disposition": `attachment; filename="${filename}"`,
        "Cache-Control": "no-cache, no-store, must-revalidate",
        Pragma: "no-cache",
        Expires: "0",
      },
    });
  } catch (err) {
    console.error("Export Error:", err);
    return NextResponse.json(
      { error: "Terjadi kesalahan internal saat mengekspor data" },
      { status: 500 }
    );
  }
}
