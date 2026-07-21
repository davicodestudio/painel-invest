import { createClient } from '@supabase/supabase-js';

const SUPABASE_URL_HARDCODED = 'https://tvemtgrdbxsqrocuivgf.supabase.co';
const SUPABASE_ANON_KEY_HARDCODED = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InR2ZW10Z3JkYnhzcXJvY3VpdmdmIiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODQ2NDc3NTAsImV4cCI6MjEwMDIyMzc1MH0._f5SPFtUZFIRVji8mbeOnNbbvZB-Zs-WpSNX4w-1ndg';

// Tenta pegar das variáveis de ambiente da Lovable/Vite, mas se falhar, usa as credenciais fixas (que são públicas e protegidas pelo RLS)
const supabaseUrl = import.meta.env?.VITE_SUPABASE_URL || process.env?.VITE_SUPABASE_URL || SUPABASE_URL_HARDCODED;
const supabaseAnonKey = import.meta.env?.VITE_SUPABASE_ANON_KEY || process.env?.VITE_SUPABASE_ANON_KEY || SUPABASE_ANON_KEY_HARDCODED;

if (!supabaseUrl || !supabaseAnonKey) {
  console.error("Missing Supabase environment variables!");
}

export const supabase = createClient(supabaseUrl, supabaseAnonKey);
