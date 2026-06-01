export interface ParsedOption {
  key: string; // "A", "B", "C", "D", "E"
  teks: string;
}

export type ImportSource = "csv" | "docx" | "pdf";

export interface ParsedQuestion {
  nomor: number | null;
  teks_soal: string;
  options: ParsedOption[];
  kunci: string | null;
  bobot: number | null;
  source?: ImportSource;
}

export interface ImportValidationError {
  nomor: number | null;
  errors: string[];
}

export interface PreviewRow extends ParsedQuestion {
  _index: number;
  _errors: string[];
  _warnings: string[];
}
