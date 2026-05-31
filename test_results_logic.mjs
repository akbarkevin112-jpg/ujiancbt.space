import { createClient } from '@supabase/supabase-js';
const serviceClient = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY);

async function run() {
  const examId = '649cecd5-b3de-4019-b16d-1274c4c29494';
  const { data: questions } = await serviceClient.from('questions').select('id, order_num, bobot, jenis_soal').eq('exam_id', examId).order('order_num', { ascending: true });
  const scoringQuestions = (questions || []).map((q) => ({ id: q.id, bobot: q.bobot, jenis_soal: q.jenis_soal || 'pilihan_ganda' }));

  const questionIds = scoringQuestions.map((q) => q.id);
  const { data: options } = await serviceClient.from('options').select('id, question_id, is_correct').in('question_id', questionIds.length > 0 ? questionIds : ['__none__']);
// eslint-disable-next-line @typescript-eslint/no-unused-vars
  const scoringOptions = (options || []).map((o) => ({ id: o.id, question_id: o.question_id, is_correct: o.is_correct }));

  const { data: sessions } = await serviceClient.from('student_sessions').select('id, nama, kelas, status, waktu_login, waktu_selesai_pengerjaan, score, infraction_count').eq('exam_id', examId).order('nama', { ascending: true });
  const sessionIds = (sessions || []).map((s) => s.id);

  let allAnswers = [];
  if (sessionIds.length > 0) {
    const { data: answers } = await serviceClient.from('student_answers').select('session_id, question_id, option_id, is_doubt, jawaban_teks, jawaban_json, nilai_diperoleh').in('session_id', sessionIds);
    allAnswers = answers || [];
  }

  console.log('All answers length:', allAnswers.length);
  
  for (const s of sessions) {
    if (s.nama !== 'fitri') continue;
    const sAnswers = allAnswers.filter((a) => a.session_id === s.id);
    console.log('sAnswers for fitri:', sAnswers.length);
    console.log('Sample option_id:', sAnswers[0]?.option_id);
    let answeredCount = 0;
    for (const q of scoringQuestions) {
        const ans = sAnswers.find(a => a.question_id === q.id);
        if (ans && ans.option_id) answeredCount++;
    }
    console.log('Calculated answered count:', answeredCount);
  }
}
run();
