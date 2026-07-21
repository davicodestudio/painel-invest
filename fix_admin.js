import { createClient } from '@supabase/supabase-js'

const url = 'https://tvemtgrdbxsqrocuivgf.supabase.co'
const service_role = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InR2ZW10Z3JkYnhzcXJvY3VpdmdmIiwicm9sZSI6InNlcnZpY2Vfcm9sZSIsImlhdCI6MTc4NDY0Nzc1MCwiZXhwIjoyMTAwMjIzNzUwfQ.TZKvvSAhdoQqenRK_jAOyoi35EUnGwhbXbSXSYh3Tn4'
const supabase = createClient(url, service_role)

async function fix() {
  const { data: users, error: listErr } = await supabase.auth.admin.listUsers()
  if (listErr) { console.error("Error listing users:", listErr); return; }
  
  for (const u of users.users) {
    if (u.email === 'admin@admin.com' || u.email === '00000000000@gestorpulse.com') {
      const { error } = await supabase.from('profiles').upsert({ id: u.id, role: 'admin', nome: 'Administrador' })
      console.log("Updated admin profile for", u.email, error || "Success")
    }
  }
}
fix()
