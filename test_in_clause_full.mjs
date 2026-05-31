import { createClient } from '@supabase/supabase-js';
const serviceClient = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY);

async function run() {
  const examId = '649cecd5-b3de-4019-b16d-1274c4c29494';
  const { data: sessions } = await serviceClient.from('student_sessions').select('id, nama').eq('exam_id', examId);
  const sessionIds = (sessions || []).map(s => s.id);
  
  const { data: answers, error } = await serviceClient.from('student_answers').select('session_id, question_id, option_id, is_doubt, jawaban_teks, jawaban_json, nilai_diperoleh').in('session_id', sessionIds);
  console.log('Answers count:', answers?.length);
  console.log('Error:', error);
}
run();
