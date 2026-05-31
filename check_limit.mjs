import { createClient } from '@supabase/supabase-js';
const supabase = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY);
async function run() {
// eslint-disable-next-line @typescript-eslint/no-unused-vars
  const { data: answers, count } = await supabase.from('student_answers').select('id', { count: 'exact' });
  console.log('Total answers in DB:', count);
}
run();
