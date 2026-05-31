import ExcelJS from "exceljs";
import { createServiceClient } from "@/lib/supabase/server";

// eslint-disable-next-line @typescript-eslint/no-unused-vars
function sanitizeFilename(name: string) {
  return name.replace(/[^a-z0-9_-]/gi, "_").toLowerCase();
}

function stripHtml(html: string) {
  return html.replace(/<[^>]*>?/gm, '');
}

// Mengekstrak Angkatan dari string Kelas (misal: "X MIPA 1" -> "X", "10-A" -> "10")
function getAngkatan(kelas: string): string {
  if (!kelas) return "UMUM";
  const parts = kelas.trim().split(/[\s-]/);
  return parts[0].toUpperCase() || "UMUM";
}

export async function generateExamExcelBuffer(exam: any /* eslint-disable-line @typescript-eslint/no-explicit-any */, results: any[], format: "csv" | "xlsx") {
  const workbook = new ExcelJS.Workbook();
  workbook.creator = "CBT Portal Pro";
  workbook.created = new Date();

  const THEME = {
    primary: "FF0F172A", // Slate 900
    secondary: "FF334155", // Slate 700
    accent: "FF2563EB", // Blue 600
    headerText: "FFFFFFFF", // White
    rowEven: "FFF8FAFC", // Slate 50
    rowOdd: "FFFFFFFF", // White
    border: "FFCBD5E1", // Slate 300
    dangerBg: "FFFEE2E2", // Red 100
    dangerText: "FF991B1B", // Red 800
    successBg: "FFDCFCE7", // Green 100
    successText: "FF166534", // Green 800
    neutralText: "FF64748B", // Slate 500
  };

  const premiumBorder: Partial<ExcelJS.Borders> = {
    top: { style: "thin", color: { argb: THEME.border } },
    left: { style: "thin", color: { argb: THEME.border } },
    bottom: { style: "thin", color: { argb: THEME.border } },
    right: { style: "thin", color: { argb: THEME.border } },
  };

  const supabase = createServiceClient();
  const { data: questions } = await supabase
    .from("questions")
    .select("id, teks_soal, order_num")
    .eq("exam_id", exam.id)
    .order("order_num", { ascending: true });

  const questionMap = new Map<string, string>();
  if (questions) {
    for (const q of questions) {
      let snippet = stripHtml(q.teks_soal || "");
      if (snippet.length > 40) snippet = snippet.substring(0, 40) + "...";
      questionMap.set(q.id, snippet);
    }
  }

  // GROUPING BERDASARKAN ANGKATAN
  // Struktur: angkatanMap -> { "X": [results...], "XI": [results...] }
  const angkatanMap = new Map<string, any /* eslint-disable-line @typescript-eslint/no-explicit-any */[]>();
  results.forEach(r => {
    const angkatan = getAngkatan(r.kelas);
    if (!angkatanMap.has(angkatan)) {
      angkatanMap.set(angkatan, []);
    }
    angkatanMap.get(angkatan)!.push(r);
  });

  // Urutkan angkatan (misal 10, 11, 12 atau X, XI, XII)
  const sortedAngkatans = Array.from(angkatanMap.keys()).sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));

  // ==========================================
  // SHEET 1: LAPORAN EKSEKUTIF (INFO UJIAN)
  // ==========================================
  if (format === "xlsx") {
    const sheetInfo = workbook.addWorksheet("Laporan Eksekutif", {
      views: [{ showGridLines: false }],
    });
    
    sheetInfo.getColumn(1).width = 4;
    sheetInfo.getColumn(2).width = 30;
    sheetInfo.getColumn(3).width = 40;

    sheetInfo.mergeCells("B2:C3");
    const titleCell = sheetInfo.getCell("B2");
    titleCell.value = "LAPORAN HASIL UJIAN (CBT)";
    titleCell.font = { name: "Arial", size: 18, bold: true, color: { argb: THEME.primary } };
    titleCell.alignment = { vertical: "middle", horizontal: "left" };

    sheetInfo.getCell("B4").value = `Dicetak pada: ${new Date().toLocaleString("id-ID")}`;
    sheetInfo.getCell("B4").font = { color: { argb: THEME.neutralText }, italic: true };

    sheetInfo.getCell("B6").value = "INFORMASI PELAKSANAAN";
    sheetInfo.getCell("B6").font = { bold: true, color: { argb: THEME.headerText } };
    sheetInfo.getCell("B6").fill = { type: "pattern", pattern: "solid", fgColor: { argb: THEME.secondary } };
    sheetInfo.getCell("B6").alignment = { vertical: "middle", horizontal: "center" };
    sheetInfo.mergeCells("B6:C6");

    const infoData = [
      ["Mata Pelajaran", exam.mapel],
      ["Tipe Ujian", exam.tipe_ujian === "internal" ? "Lokal (CBT)" : "Eksternal"],
      ["Waktu Mulai", exam.waktu_mulai ? new Date(exam.waktu_mulai).toLocaleString("id-ID") : "-"],
      ["Waktu Selesai", exam.waktu_selesai ? new Date(exam.waktu_selesai).toLocaleString("id-ID") : "-"],
      ["Jumlah Seluruh Peserta", `${results.length} Siswa`]
    ];

    let rIdx = 7;
    infoData.forEach(([k, v]) => {
      const c1 = sheetInfo.getCell(`B${rIdx}`);
      const c2 = sheetInfo.getCell(`C${rIdx}`);
      c1.value = k; c2.value = v;
      c1.font = { bold: true, color: { argb: THEME.primary } };
      c1.border = premiumBorder; c2.border = premiumBorder;
      c1.fill = { type: "pattern", pattern: "solid", fgColor: { argb: THEME.rowEven } };
      rIdx++;
    });

    // Kotak Statistik Per Angkatan
    rIdx++;
    sheetInfo.getCell(`B${rIdx}`).value = "STATISTIK KELAS / ANGKATAN";
    sheetInfo.getCell(`B${rIdx}`).font = { bold: true, color: { argb: THEME.headerText } };
    sheetInfo.getCell(`B${rIdx}`).fill = { type: "pattern", pattern: "solid", fgColor: { argb: THEME.accent } };
    sheetInfo.getCell(`B${rIdx}`).alignment = { vertical: "middle", horizontal: "center" };
    sheetInfo.mergeCells(`B${rIdx}:C${rIdx}`);
    rIdx++;

    sortedAngkatans.forEach((angkatan) => {
      const aData = angkatanMap.get(angkatan)!;
      const endRow = aData.length + 3; // Relatif terhadap sheet angkatan
      const sheetName = `Rekap - ${angkatan}`;

      sheetInfo.getCell(`B${rIdx}`).value = `Angkatan ${angkatan} (${aData.length} Peserta)`;
      sheetInfo.getCell(`C${rIdx}`).value = { formula: `AVERAGE('${sheetName}'!K4:K${endRow})`, result: 0 };
      
      const c1 = sheetInfo.getCell(`B${rIdx}`);
      const c2 = sheetInfo.getCell(`C${rIdx}`);
      c1.font = { bold: true, color: { argb: THEME.primary } };
      c2.font = { bold: true, size: 12 };
      c2.alignment = { horizontal: "center" };
      c1.border = premiumBorder; c2.border = premiumBorder;
      c1.fill = { type: "pattern", pattern: "solid", fgColor: { argb: THEME.rowEven } };
      rIdx++;
    });
  }

  // ==========================================
  // LOOP PER ANGKATAN: SHEET REKAP & SHEET ANALISIS
  // ==========================================
  sortedAngkatans.forEach((angkatan) => {
    const angkatanResults = angkatanMap.get(angkatan)!;

    // SORTING DALAM 1 ANGKATAN: Berdasarkan Kelas (Ascending), lalu Skor (Descending)
    const rankedResults = [...angkatanResults].sort((a, b) => {
      const classCmp = (a.kelas || "").localeCompare(b.kelas || "");
      if (classCmp !== 0) return classCmp;
      return (b.score ?? 0) - (a.score ?? 0);
    });

    // Assign peringkat per KELAS
    let currentClass = "";
    let currentRank = 1;
    let currentScore = -1;
    let itemsAtCurrentRank = 0;

    const resultsWithRank = rankedResults.map((r) => {
      if (r.kelas !== currentClass) {
        currentClass = r.kelas;
        currentRank = 1;
        currentScore = -1;
        itemsAtCurrentRank = 0;
      }

      const s = r.score ?? 0;
      if (s !== currentScore) {
        currentRank = currentRank + itemsAtCurrentRank;
        currentScore = s;
        itemsAtCurrentRank = 1;
      } else {
        itemsAtCurrentRank++;
      }
      return { ...r, rank: currentRank };
    });

    // ==========================================
    // REKAP NILAI (PER ANGKATAN)
    // ==========================================
    const sheetRekapName = format === "xlsx" ? `Rekap - ${angkatan}` : "Rekap Nilai"; // CSV only supports 1 sheet reliably, but we will write multiple
    
    const sheet1 = workbook.addWorksheet(sheetRekapName, {
      views: [{ state: "frozen", xSplit: 0, ySplit: 3, showGridLines: false }],
    });

    sheet1.mergeCells("A1:K1");
    const st1Title = sheet1.getCell("A1");
    st1Title.value = `REKAPITULASI NILAI ANGKATAN ${angkatan} - ${exam.mapel.toUpperCase()}`;
    st1Title.font = { size: 16, bold: true, color: { argb: THEME.primary } };
    st1Title.alignment = { vertical: "middle", horizontal: "center" };
    sheet1.getRow(1).height = 30;
    sheet1.getRow(2).height = 10;

    sheet1.columns = [
      { key: "rank", width: 12 },
      { key: "nama", width: 35 },
      { key: "kelas", width: 15 },
      { key: "status", width: 15 },
      { key: "login", width: 22 },
      { key: "selesai", width: 22 },
      { key: "durasi", width: 15 },
      { key: "benar", width: 12 },
      { key: "salah", width: 12 },
      { key: "pelanggaran", width: 15 },
      { key: "skor", width: 15 },
    ];

    const headers = ["Peringkat (Per Kelas)", "Nama Lengkap", "Kelas", "Status", "Waktu Login", "Waktu Selesai", "Durasi (Mnt)", "Benar", "Salah", "Pelanggaran", "Skor Akhir"];
    const hRow = sheet1.getRow(3);
    hRow.values = headers;
    hRow.height = 25;

    hRow.eachCell((cell) => {
      cell.font = { bold: true, color: { argb: THEME.headerText } };
      cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: THEME.primary } };
      cell.alignment = { vertical: "middle", horizontal: "center" };
      cell.border = premiumBorder;
    });

    resultsWithRank.forEach((r, idx) => {
      const row = sheet1.addRow({
        rank: r.rank,
        nama: r.nama,
        kelas: r.kelas,
        status: r.status,
        login: r.waktu_login ? new Date(r.waktu_login).toLocaleString("id-ID") : "-",
        selesai: r.waktu_selesai ? new Date(r.waktu_selesai).toLocaleString("id-ID") : "-",
        durasi: r.durasi_menit !== null ? r.durasi_menit : 0,
        benar: r.benar,
        salah: r.salah,
        pelanggaran: r.infraction_count,
        skor: r.score,
      });

      row.height = 20;
      const isEven = idx % 2 === 0;
      const rowColor = isEven ? THEME.rowEven : THEME.rowOdd;

      row.eachCell((cell, colNumber) => {
        cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: rowColor } };
        cell.border = premiumBorder;
        cell.alignment = { vertical: "middle", horizontal: colNumber === 2 ? "left" : "center" };
        if (colNumber === 2) {
          cell.alignment = { vertical: "middle", horizontal: "left", indent: 1 };
        }
      });
    });

    if (format === "xlsx") {
      const startDataRow = 4;
      const endDataRow = resultsWithRank.length + 3;
      sheet1.addConditionalFormatting({
        ref: `K${startDataRow}:K${endDataRow}`,
        rules: [
          {
            type: "cellIs",
            priority: 1,
            operator: "lessThan",
            formulae: ["75"],
            style: {
              fill: { type: "pattern", pattern: "solid", bgColor: { argb: THEME.dangerBg } },
              font: { color: { argb: THEME.dangerText }, bold: true }
            },
          },
          {
            type: "dataBar",
            priority: 2,
            cfvo: [{ type: "num", value: 0 }, { type: "num", value: 100 }]
          }
        ]
      });
      // Add autofilter
      sheet1.autoFilter = `A3:K${endDataRow}`;
    }

    // ==========================================
    // ANALISIS BUTIR SOAL (PER ANGKATAN)
    // ==========================================
    if (format === "xlsx" && resultsWithRank.length > 0) {
      const sheet2 = workbook.addWorksheet(`Analisis - ${angkatan}`, {
        views: [{ state: "frozen", xSplit: 2, ySplit: 3, showGridLines: false }],
      });

      const allQuestions = [...resultsWithRank[0].details].sort((a, b) => a.question_order - b.question_order);
      
      const maxCol = allQuestions.length + 2;
      sheet2.mergeCells(1, 1, 1, maxCol);
      const st2Title = sheet2.getCell(1, 1);
      st2Title.value = `ANALISIS KESULITAN SOAL ANGKATAN ${angkatan} - ${exam.mapel.toUpperCase()}`;
      st2Title.font = { size: 16, bold: true, color: { argb: THEME.primary } };
      st2Title.alignment = { vertical: "middle", horizontal: "center" };
      sheet2.getRow(1).height = 30;

      const headerRow1 = ["Nama Peserta", "Kelas"];
      const headerRow2 = ["", ""];

      allQuestions.forEach((q) => {
        headerRow1.push(`Soal ${q.question_order}`);
        headerRow2.push(questionMap.get(q.question_id) || "-");
      });

      const hRow1Obj = sheet2.addRow(headerRow1);
      const hRow2Obj = sheet2.addRow(headerRow2);
      hRow1Obj.height = 25;
      hRow2Obj.height = 45;

      const cols: Partial<ExcelJS.Column>[] = [
        { key: "nama", width: 30 },
        { key: "kelas", width: 12 },
      ];
      allQuestions.forEach((q) => {
        cols.push({ key: `q_${q.question_id}`, width: 12 });
      });
      sheet2.columns = cols;

      resultsWithRank.forEach((r, idx) => {
        const rowData: Record<string, any /* eslint-disable-line @typescript-eslint/no-explicit-any */> = { nama: r.nama, kelas: r.kelas };
        
        r.details.forEach((d: any /* eslint-disable-line @typescript-eslint/no-explicit-any */) => {
          if (d.student_option_id === null && !d.is_doubt) {
            rowData[`q_${d.question_id}`] = "-";
          } else {
            rowData[`q_${d.question_id}`] = d.is_correct ? 1 : 0;
          }
        });
        
        const row = sheet2.addRow(rowData);
        row.height = 20;
        const isEven = idx % 2 === 0;
        
        row.eachCell((cell, colNumber) => {
          cell.border = premiumBorder;
          cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: isEven ? THEME.rowEven : THEME.rowOdd } };
          
          if (colNumber > 2) {
            cell.alignment = { vertical: "middle", horizontal: "center" };
            if (cell.value === 1) cell.font = { color: { argb: THEME.successText }, bold: true };
            else if (cell.value === 0) cell.font = { color: { argb: THEME.dangerText }, bold: true };
            else if (cell.value === "-") cell.font = { color: { argb: THEME.neutralText } };
          } else {
            cell.alignment = { vertical: "middle", horizontal: "left", indent: colNumber === 1 ? 1 : 0 };
          }
        });
      });

      const statsRow: any /* eslint-disable-line @typescript-eslint/no-explicit-any */[] = ["Tingkat Kesulitan (% Benar)", ""];
      allQuestions.forEach((q, idx) => {
        const colLetter = sheet2.getColumn(idx + 3).letter;
        const startCell = `${colLetter}4`;
        const endCell = `${colLetter}${resultsWithRank.length + 3}`;
        statsRow.push({ formula: `SUM(${startCell}:${endCell})/${resultsWithRank.length}`, result: 0 });
      });
      
      const statsRowObj = sheet2.addRow(statsRow);
      statsRowObj.height = 30;
      statsRowObj.eachCell((cell, colNumber) => {
        cell.font = { bold: true, color: { argb: THEME.headerText } };
        cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: THEME.secondary } };
        cell.border = premiumBorder;
        cell.alignment = { vertical: "middle", horizontal: colNumber > 2 ? "center" : "right", indent: 1 };
        if (colNumber > 2) cell.numFmt = "0%";
      });

      [2, 3].forEach(rIdx => {
        sheet2.getRow(rIdx).eachCell((cell) => {
          cell.font = { bold: true, color: { argb: THEME.headerText }, size: rIdx === 3 ? 9 : 11 };
          cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: THEME.primary } };
          cell.alignment = { vertical: "middle", horizontal: "center", wrapText: rIdx === 3 };
          cell.border = premiumBorder;
        });
      });

      sheet2.mergeCells("A2:A3");
      sheet2.mergeCells("B2:B3");
      sheet2.getCell("A2").value = "Nama Peserta";
      sheet2.getCell("B2").value = "Kelas";

      const endColLetter = sheet2.getColumn(allQuestions.length + 2).letter;
      sheet2.addConditionalFormatting({
        ref: `C${resultsWithRank.length + 4}:${endColLetter}${resultsWithRank.length + 4}`,
        rules: [
          {
            type: "cellIs",
            priority: 1,
            operator: "lessThan",
            formulae: ["0.3"],
            style: {
              fill: { type: "pattern", pattern: "solid", bgColor: { argb: "FFFFEDD5" } },
              font: { color: { argb: "FFC2410C" }, bold: true }
            },
          }
        ]
      });
      // Add autofilter to analisis sheet too
      sheet2.autoFilter = `A3:B${resultsWithRank.length + 3}`;
    }
  });

  // ==========================================
  // EXPORT
  // ==========================================
  if (format === "csv") {
    // If multiple sheets, CSV writer of exceljs only dumps the first one usually. 
    // This is a known limitation, but users requesting advanced formats typically use xlsx.
    return (await workbook.csv.writeBuffer()) as unknown as Buffer;
  }
  return (await workbook.xlsx.writeBuffer()) as unknown as Buffer;
}
