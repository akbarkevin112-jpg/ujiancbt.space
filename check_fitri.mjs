import { createClient } from '@supabase/supabase-js';
const supabase = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY);
async function run() {
  const { data: session } = await supabase.from('student_sessions').select('id, nama, score, exam_id').eq('nama', 'fitri').single();
  console.log('Session:', session);
  if(session) {
    const { data: answers } = await supabase.from('student_answers').select('question_id, option_id').eq('session_id', session.id);
    console.log('Answers count:', answers?.length);
    console.log('Sample answer:', answers?.[0]);
  }
}
run();
