import { NextRequest, NextResponse } from "next/server";
import { createServiceClient } from "@/lib/supabase/server";

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ sessionId: string }> }
) {
  const { sessionId } = await params;
  const formData = await request.formData();
  const exitCode = (formData.get("exit_code") as string)?.trim();

  if (!exitCode) {
    return NextResponse.redirect(
      new URL(`/exam/${sessionId}/exit?error=Kode+keluar+wajib+diisi`, request.url)
    );
  }

  const supabase = createServiceClient();

  // Ambil session + exam exit_code
  const { data: session } = await supabase
    .from("student_sessions")
    .select("id, status, exam_id")
    .eq("id", sessionId)
    .single();

  if (!session) {
    return NextResponse.redirect(new URL("/exam", request.url));
  }

  const { data: exam } = await supabase
    .from("exams")
    .select("exit_code")
    .eq("id", session.exam_id)
    .single();

  if (!exam) {
    return NextResponse.redirect(new URL("/exam", request.url));
  }

  // Cocokkan exit code (case-insensitive)
  if (exitCode.toUpperCase() !== exam.exit_code.toUpperCase()) {
    return NextResponse.redirect(
      new URL(`/exam/${sessionId}/exit?error=Kode+keluar+salah`, request.url)
    );
  }

  // Update status menjadi exit_verified
  await supabase
    .from("student_sessions")
    .update({ status: "exit_verified" })
    .eq("id", sessionId);

  // Redirect ke halaman awal (login token)
  return NextResponse.redirect(new URL("/exam", request.url));
}
