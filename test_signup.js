import { createClient } from '@supabase/supabase-js'

const SUPABASE_URL_HARDCODED = 'https://tvemtgrdbxsqrocuivgf.supabase.co';
const SUPABASE_ANON_KEY_HARDCODED = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InR2ZW10Z3JkYnhzcXJvY3VpdmdmIiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODQ2NDc3NTAsImV4cCI6MjEwMDIyMzc1MH0._f5SPFtUZFIRVji8mbeOnNbbvZB-Zs-WpSNX4w-1ndg';

const tempSupabase = createClient(SUPABASE_URL_HARDCODED, SUPABASE_ANON_KEY_HARDCODED, {
  auth: { persistSession: false, autoRefreshToken: false }
})

async function testSignup() {
  const { data, error } = await tempSupabase.auth.signUp({
    email: 'test_signup@gestorpulse.com',
    password: 'password123'
  })
  console.log("Data:", data)
  console.log("Error:", error)
}
testSignup()
