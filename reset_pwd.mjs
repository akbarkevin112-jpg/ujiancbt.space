import { createClient } from '@supabase/supabase-js';
const supabase = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY);
async function run() {
  await supabase.auth.admin.updateUserById('a48e66d8-389a-4981-a0f5-8e93f8c753ed', { password: 'password123' });
  await supabase.auth.admin.updateUserById('d8a971dd-c8bb-4f52-bad5-5705d9d84a16', { password: 'password123' });
  console.log('Passwords reset to password123');
}
run();
