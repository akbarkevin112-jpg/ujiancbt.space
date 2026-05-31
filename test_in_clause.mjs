import { createClient } from '@supabase/supabase-js';
const serviceClient = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY);

async function run() {
  const examId = '649cecd5-b3de-4019-b16d-1274c4c29494';
// eslint-disable-next-line @typescript-eslint/no-unused-vars
  const { data: sessions, error: sessionErr } = await serviceClient.from('student_sessions').select('id, nama').eq('exam_id', examId);
  const sessionIds = (sessions || []).map(s => s.id);
  console.log('Session count:', sessionIds.length);
  
  const { data: answers, error } = await serviceClient.from('student_answers').select('session_id').in('session_id', sessionIds);
  console.log('Answers count:', answers?.length);
  console.log('Error:', error);
}
run();
