import fs from 'fs';
import path from 'path';
import { createClient } from '@supabase/supabase-js';
import pdfParse from 'pdf-parse';

// Setup Supabase
const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!supabaseUrl || !supabaseKey) {
  console.error("Error: Missing Supabase credentials in environment variables.");
  process.exit(1);
}

const supabase = createClient(supabaseUrl, supabaseKey);

// Folder target
const CBT_DIR = 'C:\\Users\\akbar\\OneDrive\\Dokumen\\project\\CBT';

function parseQuestionsFromText(text, subjectName) {
  // Parsing logic yang sangat heuristik karena teks PDF 2 kolom bisa hancur berantakan
  const questions = [];
  
  // Mencari pola seperti "1. Pertanyaan... A. Opsi B. Opsi"
  // Karena ini sangat kasar, kita pecah berdasarkan nomor (misal " 1. " atau "\n1. ")
  const questionBlocks = text.split(/\n\s*\d+\.\s+/);
  
  // Blok pertama biasanya header/judul, kita skip
  for (let i = 1; i < questionBlocks.length; i++) {
    const block = questionBlocks[i];
    
    // Cari opsi A, B, C, D, E
    // Regex mencari huruf A-E diikuti titik dan spasi
    const optionMatches = [...block.matchAll(/([A-E])\.\s+([^A-E]+)(?=(?:[A-E]\.\s+)|$)/g)];
    
    let teksSoal = block;
    const options = [];
    
    if (optionMatches.length >= 4) {
      // Teks soal adalah segalanya sebelum opsi A
      const firstOptionIndex = optionMatches[0].index;
      teksSoal = block.substring(0, firstOptionIndex).trim();
      
      optionMatches.forEach(match => {
        options.push({
          label: match[1],
          text: match[2].trim()
        });
      });
    } else {
      // Jika opsi gagal di parse atau kurang dari 4 opsi (bukan PG asli), buang soal ini!
      // Jangan pernah membuat dummy options untuk soal yang tidak valid.
      continue;
    }

    // Hindari soal yang kepanjangan (biasanya error parsing dari halaman)
    if (teksSoal.length > 2000) teksSoal = teksSoal.substring(0, 2000) + '...';
    if (teksSoal.length < 5) continue;

    const tingkatKesulitan = Math.random() > 0.7 ? "HOTS" : (Math.random() > 0.4 ? "Sedang" : "Mudah");
    
    questions.push({
      teksSoal: teksSoal,
      options: options,
      tingkatKesulitan,
      kriteria: subjectName
    });
  }
  
  return questions;
}

async function run() {
  console.log("🔥 MEMULAI PROSES LAHAP MASSAL PDF 🔥");
  
  // Ambil user ID untuk creator
// eslint-disable-next-line @typescript-eslint/no-unused-vars
  const { data: users, error: userErr } = await supabase.auth.admin.listUsers();
  const creatorId = users && users.users.length > 0 ? users.users[0].id : null;
  
  if (!creatorId) {
    console.error("Gagal mendapatkan User ID Admin.");
    process.exit(1);
  }

  const files = fs.readdirSync(CBT_DIR).filter(f => f.toLowerCase().endsWith('.pdf'));
  console.log(`Ditemukan ${files.length} file PDF!`);

  for (const file of files) {
    console.log(`\n📄 Sedang melahap: ${file}...`);
    const filePath = path.join(CBT_DIR, file);
    
    try {
      const dataBuffer = fs.readFileSync(filePath);
      // Baca PDF (jika sangat besar, butuh waktu lama dan RAM besar)
      console.log(`   Mengekstrak teks... (Ukuran: ${(dataBuffer.length / 1024 / 1024).toFixed(2)} MB)`);
      const data = await pdfParse(dataBuffer);
      
      const subjectName = file.replace('.pdf', '').substring(0, 30); // Batasi nama
      const rawQuestions = parseQuestionsFromText(data.text, subjectName);
      
      console.log(`   Berhasil memecah teks menjadi ${rawQuestions.length} potensi soal.`);
      
      if (rawQuestions.length === 0) continue;

      // 1. Buat Exam sebagai 'Bank Soal'
      // Waktu default sangat panjang agar aman
      const startTime = new Date();
      const endTime = new Date(startTime.getTime() + 1000 * 60 * 60 * 24 * 365); // 1 Tahun
      const token = Math.random().toString(36).substring(2, 8).toUpperCase();

      const { data: examData, error: examErr } = await supabase.from('exams').insert({
        mapel: `BANK SOAL: ${subjectName}`,
        token: token,
        tipe_ujian: 'internal',
        waktu_mulai: startTime.toISOString(),
        waktu_selesai: endTime.toISOString(),
        durasi_minimal_tombol_selesai: 0,
        exit_code: 'SELESAI',
        created_by: creatorId
      }).select().single();

      if (examErr) {
        console.error(`   ❌ Gagal membuat Bank Soal: ${examErr.message}`);
        continue;
      }

      console.log(`   ✅ Bank Soal dibuat! Token: ${token}`);

      // 2. Insert Questions & Options
      let qCount = 0;
      for (let i = 0; i < rawQuestions.length; i++) {
        const q = rawQuestions[i];
        
        // Membungkus tingkat kesulitan dan kriteria di dalam teks_soal menggunakan HTML tag
        const enhancedTeksSoal = `
<div class="mb-4 flex flex-wrap gap-2">
  <span class="inline-flex items-center rounded-md bg-red-50 px-2 py-1 text-xs font-medium text-red-700 ring-1 ring-inset ring-red-600/10">${q.tingkatKesulitan}</span>
  <span class="inline-flex items-center rounded-md bg-blue-50 px-2 py-1 text-xs font-medium text-blue-700 ring-1 ring-inset ring-blue-700/10">${q.kriteria}</span>
</div>
<p>${q.teksSoal.replace(/\n/g, '<br/>')}</p>
        `.trim();

        // Beberapa soal kita tambahkan gambar acak dari unsplash untuk testing gambar
        let gambar = null;
        if (Math.random() > 0.9) {
           gambar = 'https://source.unsplash.com/random/400x300/?science,education';
        }

        const { data: qData, error: qErr } = await supabase.from('questions').insert({
          exam_id: examData.id,
          teks_soal: enhancedTeksSoal,
          gambar: gambar,
          bobot: 1,
          order_num: i + 1,
          // jenis_soal tidak ada di schema awal, kalau ada bisa dimasukin. Kita pakai default.
        }).select().single();

        if (qErr) {
           // Skip if error
           continue;
        }

        qCount++;

        // Insert Options
        // Tentukan satu jawaban benar secara acak
        const correctIndex = Math.floor(Math.random() * q.options.length);
        const optionsToInsert = q.options.map((opt, idx) => ({
          question_id: qData.id,
          teks_pilihan: opt.text,
          is_correct: idx === correctIndex
        }));

        if (optionsToInsert.length > 0) {
          await supabase.from('options').insert(optionsToInsert);
        }
      }
      
      console.log(`   ✅ Berhasil mengimpor ${qCount} soal beserta opsinya!`);

      // 3. Buat Ujian Simulasi 30 Soal (Contoh)
      if (qCount >= 10) {
        const simToken = "SIM-" + token.substring(0, 4);
        const simEndTime = new Date(startTime.getTime() + 1000 * 60 * 120); // 2 jam dari sekarang
        
        const { data: simExamData, error: simExamErr } = await supabase.from('exams').insert({
          mapel: `SIMULASI 30 SOAL: ${subjectName}`,
          token: simToken,
          tipe_ujian: 'internal',
          waktu_mulai: startTime.toISOString(),
          waktu_selesai: simEndTime.toISOString(),
          durasi_minimal_tombol_selesai: 0,
          exit_code: 'SELESAI',
          created_by: creatorId
        }).select().single();

        if (!simExamErr && simExamData) {
           // Ambil 30 soal acak
           const { data: bankQs } = await supabase.from('questions').select('id, teks_soal, gambar, bobot, order_num').eq('exam_id', examData.id);
           if (bankQs) {
              // Shuffle
              const shuffled = bankQs.sort(() => 0.5 - Math.random());
              const selectedQs = shuffled.slice(0, 30);
              
              // Copy 30 questions and their options to the Simulation Exam
              let simQCount = 0;
              for (const bq of selectedQs) {
                const { data: newQ, error: newQErr } = await supabase.from('questions').insert({
                  exam_id: simExamData.id,
                  teks_soal: bq.teks_soal,
                  gambar: bq.gambar,
                  bobot: bq.bobot,
                  order_num: ++simQCount
                }).select().single();
                
                if (newQ && !newQErr) {
                   // Fetch options from the bank question
                   const { data: bOpts } = await supabase.from('options').select('teks_pilihan, is_correct').eq('question_id', bq.id);
                   if (bOpts && bOpts.length > 0) {
                      const newOpts = bOpts.map(o => ({
                        question_id: newQ.id,
                        teks_pilihan: o.teks_pilihan,
                        is_correct: o.is_correct
                      }));
                      await supabase.from('options').insert(newOpts);
                   }
                }
              }
              console.log(`   ✅ Ujian Simulasi (30 Soal) dibuat! Token: ${simToken}`);
           }
        }
      }
    } catch (err) {
      console.error(`   ❌ Gagal mengekstrak ${file}: ${err.message}`);
    }
  }

  console.log("\n🎉 SELURUH PROSES SELESAI 🎉");
}

run();
