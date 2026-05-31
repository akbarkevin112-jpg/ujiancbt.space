import { createClient } from '@supabase/supabase-js';
const supabase = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY);
async function run() {
  const now = new Date();
  const past = new Date(now.getTime() - 2 * 60 * 60 * 1000);
  const future = new Date(now.getTime() + 2 * 60 * 60 * 1000);
  
// eslint-disable-next-line @typescript-eslint/no-unused-vars
  const { data, error } = await supabase.from('exams').update({ 
    waktu_mulai: past.toISOString(), 
    waktu_selesai: future.toISOString(),
    durasi_minimal_tombol_selesai: 0
  }).eq('token', 'ROBOT2');
  
  if (error) console.error(error);
  else console.log('Updated ROBOT2 exam times');
}
run();
