import { createClient } from '@supabase/supabase-js';
const supabase = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY);
async function run() {
  const { data: exam } = await supabase.from('exams').select('id').eq('token', 'ROBOT2').single();
  if (exam) {
    await supabase.from('student_sessions').delete().eq('exam_id', exam.id);
    console.log('Cleared ROBOT2 sessions');
  }
}
run();
