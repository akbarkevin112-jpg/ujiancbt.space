import { NextResponse } from "next/server";
import { createServiceClient } from "@/lib/supabase/server";
import { getActiveUser } from "@/lib/auth";
import { canManageExamResults } from "@/lib/exam-access";
import { getExamResults } from "@/app/actions/results";

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string; sessionId: string }> }
) {
  try {
    const { id: examId, sessionId } = await params;
    
    const session = await getActiveUser();
    if (!session || !(await canManageExamResults(examId, session))) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await request.json();
    const { grades } = body; // Array of { question_id, nilai }

    if (!Array.isArray(grades)) {
      return NextResponse.json({ error: "Invalid payload format" }, { status: 400 });
    }

    const serviceClient = createServiceClient();

    // 1. Update nilai_diperoleh in student_answers for each essay question
    for (const grade of grades) {
      const { error } = await serviceClient
        .from("student_answers")
        .update({ nilai_diperoleh: grade.nilai })
        .eq("session_id", sessionId)
        .eq("question_id", grade.question_id);

      if (error) {
        console.error("Error updating grade:", error);
        return NextResponse.json({ error: "Gagal menyimpan nilai untuk soal tertentu" }, { status: 500 });
      }
    }

    // 2. Recalculate full score using the getExamResults action calculation
    // Wait for DB to settle
    await new Promise(r => setTimeout(r, 100));

    // Panggil getExamResults yang akan mengkalkulasi ulang secara on-the-fly karena nilai_diperoleh sudah terisi
    const resultsData = await getExamResults(examId);
    if (!resultsData.data) {
      throw new Error("Gagal mengambil data untuk kalkulasi ulang");
    }

    const studentNewResult = resultsData.data.results.find(r => r.session_id === sessionId);
    if (!studentNewResult || studentNewResult.score === null) {
        // Jika masih null berarti ada essay lain yang belum dinilai, ini wajar
    } else {
        // Jika sudah tidak null (sudah ada skor), simpan ke student_sessions.score
        const { error: updateScoreError } = await serviceClient
          .from("student_sessions")
          .update({ score: studentNewResult.score })
          .eq("id", sessionId);

        if (updateScoreError) {
          console.error("Error saving final score:", updateScoreError);
          return NextResponse.json({ error: "Gagal menyimpan skor akhir" }, { status: 500 });
        }
    }

    return NextResponse.json({ success: true });
  } catch (error: any /* eslint-disable-line @typescript-eslint/no-explicit-any */) {
    console.error("Grade submission error:", error);
    return NextResponse.json({ error: "Internal Server Error" }, { status: 500 });
  }
}
