// Export Word (.docx) rekap hasil ujian — versi yang bisa diedit guru + blok
// tanda tangan resmi. Memakai library `docx`. Konsumsi ReportModel bersama.

import {
  Document,
  Packer,
  Paragraph,
  TextRun,
  Table,
  TableRow,
  TableCell,
  WidthType,
  AlignmentType,
  BorderStyle,
  HeadingLevel,
} from "docx";
import type { ReportModel } from "./report-model";

const C = {
  navy: "0B1220",
  headBg: "111827",
  green: "047857",
  greenBg: "D1FAE5",
  red: "DC2626",
  redBg: "FEE2E2",
  amber: "B45309",
  amberBg: "FEF3C7",
  slate: "334155",
  muted: "64748B",
  zebra: "F8FAFC",
  white: "FFFFFF",
};

const NO_BORDER = { style: BorderStyle.NONE, size: 0, color: "FFFFFF" } as const;
const THIN = { style: BorderStyle.SINGLE, size: 4, color: "CBD5E1" } as const;

function fmt(iso: string | null): string {
  if (!iso) return "—";
  try {
    return new Date(iso).toLocaleString("id-ID", { dateStyle: "long", timeStyle: "short", timeZone: "Asia/Jakarta" }) + " WIB";
  } catch {
    return "—";
  }
}

function txt(text: string, opts: { bold?: boolean; color?: string; size?: number } = {}) {
  return new TextRun({ text, bold: opts.bold, color: opts.color, size: opts.size ?? 18 });
}

function cell(
  children: Paragraph[],
  opts: { width?: number; fill?: string; align?: (typeof AlignmentType)[keyof typeof AlignmentType] } = {}
) {
  return new TableCell({
    children,
    width: opts.width ? { size: opts.width, type: WidthType.PERCENTAGE } : undefined,
    shading: opts.fill ? { fill: opts.fill, color: "auto", type: "clear" } : undefined,
    margins: { top: 40, bottom: 40, left: 80, right: 80 },
  });
}

function para(text: string, opts: { bold?: boolean; color?: string; align?: (typeof AlignmentType)[keyof typeof AlignmentType]; size?: number } = {}) {
  return new Paragraph({ alignment: opts.align, children: [txt(text, opts)] });
}

function headCell(text: string, width: number, align: (typeof AlignmentType)[keyof typeof AlignmentType] = AlignmentType.LEFT) {
  return cell([para(text, { bold: true, color: C.white, align })], { width, fill: C.headBg });
}

function dataCell(
  text: string,
  width: number,
  opts: { align?: (typeof AlignmentType)[keyof typeof AlignmentType]; bold?: boolean; color?: string; fill?: string } = {}
) {
  return cell([para(text, { bold: opts.bold, color: opts.color, align: opts.align })], { width, fill: opts.fill });
}

function tableBorders() {
  return { top: THIN, bottom: THIN, left: THIN, right: THIN, insideHorizontal: THIN, insideVertical: THIN };
}

function ketFill(ket: string): { fill: string; color: string } {
  if (ket === "Tuntas") return { fill: C.greenBg, color: C.green };
  if (ket === "Remedial") return { fill: C.redBg, color: C.red };
  if (ket === "Tidak ikut") return { fill: C.zebra, color: C.muted };
  return { fill: C.amberBg, color: C.amber };
}

function fullPctTable(rows: TableRow[]): Table {
  return new Table({ width: { size: 100, type: WidthType.PERCENTAGE }, borders: tableBorders(), rows });
}

function metaLine(label: string, value: string): Paragraph {
  return new Paragraph({
    spacing: { after: 20 },
    children: [txt(`${label}: `, { color: C.muted }), txt(value, { bold: true, color: C.slate })],
  });
}

export interface DocxOptions {
  includeAnalysis?: boolean;
  includeAnswerKey?: boolean;
  includeSignature?: boolean;
}

export async function generateExamWordBuffer(model: ReportModel, opts: DocxOptions = {}): Promise<Buffer> {
  const { includeAnalysis = true, includeAnswerKey = true, includeSignature = true } = opts;
  const st = model.stats;
  const children: (Paragraph | Table)[] = [];

  // Kop
  children.push(new Paragraph({ alignment: AlignmentType.CENTER, children: [new TextRun({ text: model.school.nama.toUpperCase(), bold: true, size: 30, color: C.navy })] }));
  children.push(new Paragraph({ alignment: AlignmentType.CENTER, spacing: { after: 120 }, children: [new TextRun({ text: "REKAP HASIL UJIAN", bold: true, size: 22, color: C.green })] }));

  children.push(metaLine("Mata Pelajaran", model.exam.mapel));
  children.push(metaLine("Jenis", model.exam.kategoriLabel ?? "—"));
  children.push(metaLine("Pelaksanaan", fmt(model.exam.waktuMulai)));
  children.push(metaLine("KKM", String(model.exam.kkm)));
  if (model.exportedBy) children.push(metaLine("Guru", model.exportedBy));

  // Ringkasan
  children.push(new Paragraph({ spacing: { before: 200, after: 80 }, heading: HeadingLevel.HEADING_3, children: [txt("Ringkasan", { bold: true, color: C.navy, size: 22 })] }));
  const statPairs: [string, string][] = [
    ["Peserta", String(st.peserta)],
    ["Rata-rata", st.rataRata !== null ? String(st.rataRata) : "—"],
    ["Tertinggi", st.tertinggi !== null ? String(st.tertinggi) : "—"],
    ["Terendah", st.terendah !== null ? String(st.terendah) : "—"],
    ["Tuntas", String(st.tuntas)],
    ["Remedial", String(st.remedial)],
    ["Essay belum dinilai", String(st.pendingEssay)],
    ["Total pelanggaran", String(st.pelanggaran)],
  ];
  children.push(
    fullPctTable(
      statPairs.map(([k, v]) =>
        new TableRow({
          children: [dataCell(k, 60, { color: C.slate }), dataCell(v, 40, { bold: true, align: AlignmentType.RIGHT, color: C.navy })],
        })
      )
    )
  );

  // Rekap per kelas
  if (model.perClass.length > 1) {
    children.push(new Paragraph({ spacing: { before: 240, after: 80 }, heading: HeadingLevel.HEADING_3, children: [txt("Rekap per Kelas", { bold: true, color: C.navy, size: 22 })] }));
    const rows: TableRow[] = [
      new TableRow({
        tableHeader: true,
        children: [headCell("Kelas", 34), headCell("Jumlah", 16, AlignmentType.CENTER), headCell("Rata-rata", 20, AlignmentType.CENTER), headCell("Tuntas", 15, AlignmentType.CENTER), headCell("Remedial", 15, AlignmentType.CENTER)],
      }),
      ...model.perClass.map((c, i) =>
        new TableRow({
          children: [
            dataCell(c.kelas, 34, { bold: true, fill: i % 2 ? C.zebra : undefined }),
            dataCell(String(c.jumlah), 16, { align: AlignmentType.CENTER, fill: i % 2 ? C.zebra : undefined }),
            dataCell(c.rataRata !== null ? String(c.rataRata) : "—", 20, { align: AlignmentType.CENTER, fill: i % 2 ? C.zebra : undefined }),
            dataCell(String(c.tuntas), 15, { align: AlignmentType.CENTER, color: C.green, fill: i % 2 ? C.zebra : undefined }),
            dataCell(String(c.remedial), 15, { align: AlignmentType.CENTER, color: C.red, fill: i % 2 ? C.zebra : undefined }),
          ],
        })
      ),
    ];
    children.push(fullPctTable(rows));
  }

  // Rekap Nilai
  children.push(new Paragraph({ spacing: { before: 240, after: 80 }, heading: HeadingLevel.HEADING_3, children: [txt(`Rekap Nilai (${model.studentOrderTitle ?? "urut peringkat"})`, { bold: true, color: C.navy, size: 22 })] }));
  const rekapRows: TableRow[] = [
    new TableRow({
      tableHeader: true,
      children: [
        headCell("No", 7, AlignmentType.CENTER), headCell("Nama", 28), headCell("Kelas", 12),
        headCell("B", 7, AlignmentType.CENTER), headCell("S", 7, AlignmentType.CENTER), headCell("K", 7, AlignmentType.CENTER),
        headCell("Skor", 13, AlignmentType.CENTER), headCell("Keterangan", 19, AlignmentType.CENTER),
      ],
    }),
    ...model.students.map((r, i) => {
      const z = i % 2 ? C.zebra : undefined;
      const k = ketFill(r.ketLabel);
      return new TableRow({
        children: [
          dataCell(r.noLabel ?? String(r.rank), 7, { align: AlignmentType.CENTER, color: C.muted, fill: z }),
          dataCell(r.nama, 28, { bold: true, color: C.navy, fill: z }),
          dataCell(r.kelas, 12, { fill: z }),
          dataCell(r.benar === null ? "—" : String(r.benar), 7, { align: AlignmentType.CENTER, color: C.green, fill: z }),
          dataCell(r.salah === null ? "—" : String(r.salah), 7, { align: AlignmentType.CENTER, color: C.red, fill: z }),
          dataCell(r.kosong === null ? "—" : String(r.kosong), 7, { align: AlignmentType.CENTER, color: C.muted, fill: z }),
          dataCell(r.score !== null ? String(r.score) : "—", 13, { align: AlignmentType.CENTER, bold: true, color: C.navy, fill: z }),
          dataCell(r.ketLabel, 19, { align: AlignmentType.CENTER, bold: true, color: k.color, fill: k.fill }),
        ],
      });
    }),
  ];
  children.push(fullPctTable(rekapRows));

  // Analisis soal
  if (includeAnalysis && model.questions.length > 0) {
    children.push(new Paragraph({ spacing: { before: 240, after: 80 }, heading: HeadingLevel.HEADING_3, children: [txt("Analisis Butir Soal", { bold: true, color: C.navy, size: 22 })] }));
    const rows: TableRow[] = [
      new TableRow({
        tableHeader: true,
        children: [headCell("No", 7, AlignmentType.CENTER), headCell("Soal", 53), headCell("Benar", 13, AlignmentType.CENTER), headCell("% Benar", 12, AlignmentType.CENTER), headCell("Tingkat", 15, AlignmentType.CENTER)],
      }),
      ...model.questions.map((q, i) => {
        const z = i % 2 ? C.zebra : undefined;
        const color = q.difficulty === "Sulit" ? C.red : q.difficulty === "Sedang" ? C.amber : C.green;
        return new TableRow({
          children: [
            dataCell(String(q.order), 7, { align: AlignmentType.CENTER, color: C.muted, fill: z }),
            dataCell(q.teks || "—", 53, { fill: z }),
            dataCell(`${q.benar}/${st.peserta}`, 13, { align: AlignmentType.CENTER, fill: z }),
            dataCell(`${q.persenBenar}%`, 12, { align: AlignmentType.CENTER, bold: true, fill: z }),
            dataCell(q.difficulty, 15, { align: AlignmentType.CENTER, bold: true, color, fill: z }),
          ],
        });
      }),
    ];
    children.push(fullPctTable(rows));
  }

  // Kunci jawaban
  if (includeAnswerKey && model.answerKey.length > 0) {
    children.push(new Paragraph({ spacing: { before: 240, after: 80 }, heading: HeadingLevel.HEADING_3, children: [txt("Kunci Jawaban", { bold: true, color: C.navy, size: 22 })] }));
    const rows: TableRow[] = [
      new TableRow({ tableHeader: true, children: [headCell("No", 7, AlignmentType.CENTER), headCell("Soal", 50), headCell("Kunci", 43)] }),
      ...model.answerKey.map((q, i) => {
        const z = i % 2 ? C.zebra : undefined;
        return new TableRow({
          children: [
            dataCell(String(q.order), 7, { align: AlignmentType.CENTER, color: C.muted, fill: z }),
            dataCell(q.teks || "—", 50, { fill: z }),
            dataCell(q.kunci, 43, { bold: true, color: C.green, fill: z }),
          ],
        });
      }),
    ];
    children.push(fullPctTable(rows));
  }

  // Tanda tangan
  if (includeSignature) {
    const today = new Date(model.generatedAt).toLocaleDateString("id-ID", { dateStyle: "long", timeZone: "Asia/Jakarta" } as Intl.DateTimeFormatOptions);
    const noBorders = { top: NO_BORDER, bottom: NO_BORDER, left: NO_BORDER, right: NO_BORDER, insideHorizontal: NO_BORDER, insideVertical: NO_BORDER };
    children.push(new Paragraph({ spacing: { before: 360 }, children: [] }));
    children.push(
      new Table({
        width: { size: 100, type: WidthType.PERCENTAGE },
        borders: noBorders,
        rows: [
          new TableRow({
            children: [
              cell([para("Mengetahui,", { align: AlignmentType.CENTER }), para("Kepala Sekolah", { align: AlignmentType.CENTER })], { width: 50 }),
              cell([para(today, { align: AlignmentType.CENTER }), para("Guru Mata Pelajaran", { align: AlignmentType.CENTER })], { width: 50 }),
            ],
          }),
          new TableRow({
            children: [
              cell([new Paragraph({ spacing: { before: 900 }, alignment: AlignmentType.CENTER, children: [txt("(________________________)", { bold: true })] })], { width: 50 }),
              cell([new Paragraph({ spacing: { before: 900 }, alignment: AlignmentType.CENTER, children: [txt(model.exportedBy ? model.exportedBy : "(________________________)", { bold: true })] })], { width: 50 }),
            ],
          }),
        ],
      })
    );
  }

  const doc = new Document({
    creator: "Ujian CBT",
    title: `Rekap ${model.exam.mapel}`,
    sections: [{ properties: {}, children }],
  });

  return (await Packer.toBuffer(doc)) as Buffer;
}
