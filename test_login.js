import { createClient } from '@supabase/supabase-js'

const SUPABASE_URL_HARDCODED = 'https://tvemtgrdbxsqrocuivgf.supabase.co';
const SUPABASE_ANON_KEY_HARDCODED = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InR2ZW10Z3JkYnhzcXJvY3VpdmdmIiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODQ2NDc3NTAsImV4cCI6MjEwMDIyMzc1MH0._f5SPFtUZFIRVji8mbeOnNbbvZB-Zs-WpSNX4w-1ndg';
const supabase = createClient(SUPABASE_URL_HARDCODED, SUPABASE_ANON_KEY_HARDCODED)

async function testUser() {
  const { data, error } = await supabase.auth.signInWithPassword({
    email: 'admin@admin.com',
    password: 'admin123'
  })
  
  if (error) {
    console.log("Login error:", error); return;
  }
  
  console.log("Logged in as:", data.user.id)
  
  const { data: prof, error: profErr } = await supabase.from('profiles').select('*').eq('id', data.user.id).single()
  
  console.log("Profile fetched:", prof)
  console.log("Profile error:", profErr)
}

testUser()
