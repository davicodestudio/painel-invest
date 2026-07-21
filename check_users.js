import { createClient } from '@supabase/supabase-js'

const url = 'https://tvemtgrdbxsqrocuivgf.supabase.co'
const service_role = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InR2ZW10Z3JkYnhzcXJvY3VpdmdmIiwicm9sZSI6InNlcnZpY2Vfcm9sZSIsImlhdCI6MTc4NDY0Nzc1MCwiZXhwIjoyMTAwMjIzNzUwfQ.TZKvvSAhdoQqenRK_jAOyoi35EUnGwhbXbSXSYh3Tn4'
const supabase = createClient(url, service_role)

async function check() {
  const { data: users, error: listErr } = await supabase.auth.admin.listUsers()
  console.log("Users:", users.users.map(u => ({ email: u.email, id: u.id })))
}
check()
