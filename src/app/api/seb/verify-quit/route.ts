import { NextResponse } from "next/server";
import { getServiceRoleClient } from "@/lib/supabase/server";

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { code } = body;

    if (!code || typeof code !== "string") {
      return NextResponse.json({ error: "Kode tidak valid" }, { status: 400 });
    }

    const supabase = getServiceRoleClient();

    // Cek apakah kode ada dan belum dipakai
    const { data: codeData, error: fetchError } = await supabase
      .from("seb_quit_codes")
      .select("*")
      .eq("code", code)
      .eq("is_used", false)
      .single();

    if (fetchError || !codeData) {
      return NextResponse.json(
        { error: "Kode salah atau sudah hangus!" },
        { status: 400 }
      );
    }

    // Tandai kode sebagai terpakai (hangus)
    const { error: updateError } = await supabase
      .from("seb_quit_codes")
      .update({
        is_used: true,
        used_at: new Date().toISOString(),
      })
      .eq("id", codeData.id);

    if (updateError) {
      console.error("Gagal menghanguskan kode:", updateError);
      return NextResponse.json(
        { error: "Terjadi kesalahan server saat memvalidasi kode" },
        { status: 500 }
      );
    }

    // Berhasil, beri respons sukses
    return NextResponse.json({ success: true, message: "Kode berhasil diverifikasi" });
  } catch (err: any /* eslint-disable-line @typescript-eslint/no-explicit-any */) {
    console.error("SEB verify quit error:", err);
    return NextResponse.json(
      { error: "Kesalahan server internal" },
      { status: 500 }
    );
  }
}
