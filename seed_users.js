import { createClient } from '@supabase/supabase-js'

const url = 'https://tvemtgrdbxsqrocuivgf.supabase.co'
const service_role = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InR2ZW10Z3JkYnhzcXJvY3VpdmdmIiwicm9sZSI6InNlcnZpY2Vfcm9sZSIsImlhdCI6MTc4NDY0Nzc1MCwiZXhwIjoyMTAwMjIzNzUwfQ.TZKvvSAhdoQqenRK_jAOyoi35EUnGwhbXbSXSYh3Tn4'
const supabase = createClient(url, service_role)

async function seed() {
  console.log("Creating admin...")
  const { data: admin, error: aErr } = await supabase.auth.admin.createUser({
    email: 'admin@admin.com',
    password: 'admin123',
    email_confirm: true
  })
  
  if (aErr && !aErr.message.includes('already exists')) {
    console.log("Admin Error:", aErr)
  } else if (admin?.user) {
    const { error: pErr } = await supabase.from('profiles').upsert({ id: admin.user.id, role: 'admin', nome: 'Administrador' })
    if (pErr) console.log("Profile Error Admin:", pErr)
    else console.log("Admin created!")
  }

  console.log("Creating test user...")
  const { data: teste, error: tErr } = await supabase.auth.admin.createUser({
    email: 'teste@teste.com',
    password: 'teste123',
    email_confirm: true
  })
  
  if (tErr && !tErr.message.includes('already exists')) {
    console.log("Teste Error:", tErr)
  } else if (teste?.user) {
    const { error: pErr } = await supabase.from('profiles').upsert({ id: teste.user.id, role: 'user', nome: 'Usuário Teste' })
    if (pErr) console.log("Profile Error Teste:", pErr)
    else console.log("Test user created!")
  }
}

seed()
