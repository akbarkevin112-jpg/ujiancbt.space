import { NextResponse } from "next/server";

export async function GET() {
  // SEB client akan mendeteksi navigasi ke URL ini
  // dan otomatis melakukan Quit jika dikonfigurasi demikian di .seb (quitURL).
  // Kita kembalikan halaman HTML sederhana agar browser menampilkan sesuatu 
  // sebelum ditutup secara paksa oleh client SEB.
  return new NextResponse(
    `<html>
      <head>
        <title>Menutup Ujian...</title>
      </head>
      <body style="font-family: sans-serif; display: flex; justify-content: center; align-items: center; height: 100vh; background: #000; color: #fff;">
        <h1>Menutup Safe Exam Browser...</h1>
        <p>Jika aplikasi tidak tertutup secara otomatis, beritahu pengawas.</p>
      </body>
    </html>`,
    {
      status: 200,
      headers: {
        "Content-Type": "text/html",
      },
    }
  );
}
