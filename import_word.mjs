// eslint-disable-next-line @typescript-eslint/no-unused-vars
import fs from 'fs';
// eslint-disable-next-line @typescript-eslint/no-unused-vars
import path from 'path';
import { createClient } from '@supabase/supabase-js';
import mammoth from 'mammoth';

// Setup Supabase
const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!supabaseUrl || !supabaseKey) {
  console.error("Error: Missing Supabase credentials in environment variables.");
  process.exit(1);
}

const supabase = createClient(supabaseUrl, supabaseKey);
const filePath = 'C:\\Users\\akbar\\OneDrive\\Dokumen\\project\\CBT\\Soal_Sejarah_Jawaban_Dibold.docx';

async function run() {
  console.log("🔥 MEMULAI IMPORT DARI WORD (DOCX) 🔥");
  
  const { data: users } = await supabase.auth.admin.listUsers();
  const creatorId = users && users.users.length > 0 ? users.users[0].id : null;

  try {
    const result = await mammoth.convertToHtml({ path: filePath });
    const html = result.value;

    // Memecah teks berdasarkan pola "<p>Angka. "
    // Contoh: <p>1. Pertanyaan
    // Hati-hati dengan tag <strong> yang mungkin ada sebelum angka jika seluruh soal dibold.
    const questionBlocks = html.split(/<p>(?:<strong>)?\d+\.\s/);
    
    const parsedQuestions = [];
    
    // Blok pertama (index 0) biasanya kosong atau header
    for (let i = 1; i < questionBlocks.length; i++) {
      let blockHtml = questionBlocks[i];
      
      // Karena kita men-split menggunakan "<p>1. ", paragraf pembuka soal hilang "<p>" nya.
      // Mari kita tambahkan kembali agar HTML valid
      blockHtml = "<p>" + blockHtml;

      // Pisahkan opsi berdasarkan pola "<p>A. ", "<p><strong>A. "
      // Regex ini mencari awal opsi A-E.
      // Pola: <p>(<strong>)?\s*[A-E]\.\s
      const optionSplitRegex = /<p>(?:<strong>)?\s*([A-E])\.\s/g;
      
      let teksSoal = "";
      const options = [];
      const matches = Array.from(blockHtml.matchAll(optionSplitRegex));

      if (matches.length > 0) {
        // Teks soal adalah segala sesuatu sebelum match pertama
        teksSoal = blockHtml.substring(0, matches[0].index).trim();

        for (let j = 0; j < matches.length; j++) {
          const match = matches[j];
          const optionLabel = match[1];
          const optionStartIndex = match.index;
          
          // Ujung dari opsi ini adalah awal dari opsi berikutnya, atau akhir string
          const optionEndIndex = (j < matches.length - 1) ? matches[j+1].index : blockHtml.length;
          
          let optionHtml = blockHtml.substring(optionStartIndex, optionEndIndex);
          
          // Cek apakah opsi ini adalah jawaban benar (mengandung <strong>...</strong>)
          const isCorrect = optionHtml.includes("<strong>");
          
          // Bersihkan HTML dari opsi
          let cleanOptionText = optionHtml
            .replace(/<p>(?:<strong>)?\s*[A-E]\.\s/, "") // hapus prefix "A. "
            .replace(/<\/strong>/g, "")
            .replace(/<strong>/g, "")
            .replace(/<\/p>/g, "")
            .replace(/<p>/g, " ")
            .trim();

          options.push({
            label: optionLabel,
            text: cleanOptionText,
            isCorrect: isCorrect
          });
        }
      }

      if (options.length >= 4) {
        const tingkatKesulitan = Math.random() > 0.7 ? "HOTS" : (Math.random() > 0.4 ? "Sedang" : "Mudah");
        parsedQuestions.push({
          teksSoal,
          options,
          tingkatKesulitan,
          kriteria: "Sejarah"
        });
      }
    }

    console.log(`Berhasil memecah HTML menjadi ${parsedQuestions.length} soal presisi.`);
    
    if (parsedQuestions.length === 0) {
      console.log("Tidak ada soal yang terdeteksi!");
      return;
    }

    // 1. Buat Ujian
    const startTime = new Date();
    const endTime = new Date(startTime.getTime() + 1000 * 60 * 60 * 24 * 365);
    const token = Math.random().toString(36).substring(2, 8).toUpperCase();

    const { data: examData, error: examErr } = await supabase.from('exams').insert({
      mapel: `BANK SOAL: Sejarah (Word Import)`,
      token: token,
      tipe_ujian: 'bank',
      waktu_mulai: startTime.toISOString(),
      waktu_selesai: endTime.toISOString(),
      durasi_minimal_tombol_selesai: 0,
      exit_code: 'SELESAI',
      created_by: creatorId
    }).select().single();

    if (examErr) throw examErr;
    console.log(`✅ Ujian dibuat! Token: ${token}`);

    // 2. Insert Questions
    let insertedCount = 0;
    for (let i = 0; i < parsedQuestions.length; i++) {
      const q = parsedQuestions[i];
      
      const enhancedTeksSoal = `
<div class="mb-4 flex flex-wrap gap-2">
  <span class="inline-flex items-center rounded-md bg-red-50 px-2 py-1 text-xs font-medium text-red-700 ring-1 ring-inset ring-red-600/10">${q.tingkatKesulitan}</span>
  <span class="inline-flex items-center rounded-md bg-blue-50 px-2 py-1 text-xs font-medium text-blue-700 ring-1 ring-inset ring-blue-700/10">${q.kriteria}</span>
</div>
<div class="question-content">
  ${q.teksSoal}
</div>
      `.trim();

      const { data: qData, error: qErr } = await supabase.from('questions').insert({
        exam_id: examData.id,
        teks_soal: enhancedTeksSoal,
        bobot: 1,
        order_num: i + 1,
      }).select().single();

      if (qErr) continue;
      insertedCount++;

      // Insert Options
      // Pastikan minimal ada 1 jawaban benar (fallback ke index 0 jika tidak ada yg dibold)
      const hasCorrect = q.options.some(o => o.isCorrect);
      
      const optionsToInsert = q.options.map((opt, idx) => ({
        question_id: qData.id,
        teks_pilihan: opt.text,
        is_correct: opt.isCorrect || (!hasCorrect && idx === 0)
      }));

      if (optionsToInsert.length > 0) {
        await supabase.from('options').insert(optionsToInsert);
      }
    }

    console.log(`✅ Selesai mengimpor ${insertedCount} soal dari file Word!`);

  } catch (err) {
    console.error("Error:", err.message);
  }
}

run();
