import { NextResponse } from "next/server";
import { getActiveUser } from "@/lib/auth";
import { RAPOR_IMPORT_COLUMNS } from "@/lib/rapor/constants";

const XLSX_TYPE =
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";

/**
 * Endpoint unduh untuk fitur Rapor.
 * Fase 2: `?template=identitas` → template Excel impor identitas siswa.
 * (Cabang ekspor PDF akademik/keasramaan ditambahkan pada fase berikutnya.)
 */
export async function GET(request: Request) {
  const session = await getActiveUser();
  if (!session || !["admin", "teacher"].includes(session.profile.role)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { searchParams } = new URL(request.url);
  const template = searchParams.get("template");

  if (template === "identitas") {
    const ExcelJS = (await import("exceljs")).default;
    const wb = new ExcelJS.Workbook();
    const ws = wb.addWorksheet("Identitas Siswa");
    ws.columns = RAPOR_IMPORT_COLUMNS.map((c) => ({
      header: c.header,
      key: c.key,
      width: Math.max(16, c.header.length + 2),
    }));
    ws.getRow(1).font = { bold: true };
    ws.addRow({
      kelas: "X-1",
      nama: "Nama Contoh Siswa",
      nisn: "0000000000",
      tempat_lahir: "Bandung",
      tanggal_lahir: "2009-01-02",
      jenis_kelamin: "Laki-laki",
      agama: "Islam",
    });

    const buf = await wb.xlsx.writeBuffer();
    return new NextResponse(buf as unknown as BodyInit, {
      status: 200,
      headers: {
        "Content-Type": XLSX_TYPE,
        "Content-Disposition": 'attachment; filename="template-rapor-identitas.xlsx"',
        "Cache-Control": "no-cache, no-store, must-revalidate",
      },
    });
  }

  return NextResponse.json({ error: "Parameter tidak dikenali" }, { status: 400 });
}
