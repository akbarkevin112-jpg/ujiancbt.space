import { createClient } from '@supabase/supabase-js';

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

const supabase = createClient(supabaseUrl, supabaseKey);

async function setup() {
  const token = 'ROBOT2';
  
  // Create exam starting right now (so we don't hit the waiting room indefinitely)
  // Wait, let's test waiting room first? If we want to test waiting room, start it 5 mins from now.
  const now = new Date();
  const startTime = new Date(now.getTime() + 2 * 60000); // 2 mins from now
  const endTime = new Date(now.getTime() + 60 * 60000); // 1 hour

  const { data: exam, error: errExam } = await supabase.from('exams').insert({
    mapel: 'Ujian E2E Robot',
    token: token,
    tipe_ujian: 'internal',
    waktu_mulai: startTime.toISOString(),
    waktu_selesai: endTime.toISOString(),
    durasi_minimal_tombol_selesai: 0,
    acak_soal: false,
    acak_opsi: false,
    exit_code: 'EXIT123',
    proctor_pin: 'PIN123'
  }).select('id').single();

  if (errExam) {
    console.error('Failed to create exam:', errExam);
    process.exit(1);
  }

  // Create some questions
  const { error: errQ } = await supabase.from('questions').insert([
    {
      exam_id: exam.id,
      jenis_soal: 'pilihan_ganda',
      teks_soal: 'Berapa 1+1?',
      bobot: 10,
      order_num: 1,
      terikat_sebelumnya: false
    }
  ]);

  if (errQ) {
    console.error('Failed to create question:', errQ);
  } else {
    // Add options
    const { data: questionData } = await supabase.from('questions').select('id').eq('exam_id', exam.id).single();
    
    await supabase.from('options').insert([
      { question_id: questionData.id, teks_pilihan: '1', is_correct: false },
      { question_id: questionData.id, teks_pilihan: '2', is_correct: true },
      { question_id: questionData.id, teks_pilihan: '3', is_correct: false },
      { question_id: questionData.id, teks_pilihan: '4', is_correct: false }
    ]);

    console.log('Exam created successfully! Token:', token);
  }
}

setup();
