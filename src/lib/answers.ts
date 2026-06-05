// Sumber tunggal: apakah satu baris jawaban berisi payload jawaban siswa.
// Dipakai bersama oleh: monitor (hitung "terjawab"), gerbang submit siswa,
// dan scoring (lihat scoring.ts — yang menambah aturan nilai_diperoleh).
// Murni (tanpa akses DB) agar aman dipakai di server maupun untuk unit test.

export interface AnswerPayloadShape {
  option_id?: string | null;
  jawaban_teks?: string | null;
  jawaban_json?: unknown;
}

export function hasAnswerPayload(answer: AnswerPayloadShape | null | undefined): boolean {
  if (!answer) return false;
  if (answer.option_id) return true;
  if (typeof answer.jawaban_teks === "string" && answer.jawaban_teks.trim().length > 0) return true;
  if (Array.isArray(answer.jawaban_json)) return answer.jawaban_json.length > 0;
  if (answer.jawaban_json && typeof answer.jawaban_json === "object") {
    return Object.keys(answer.jawaban_json as object).length > 0;
  }
  return false;
}
