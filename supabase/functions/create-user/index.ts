import { serve } from "https://deno.land/std@0.168.0/http/server.ts"
import { createClient } from "https://esm.sh/@supabase/supabase-js@2"

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders })
  }

  try {
    const supabase = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''
    )

    // Parse authorization header to check if caller is an admin
    const authHeader = req.headers.get('Authorization')
    if (!authHeader) throw new Error('No authorization header')
    const token = authHeader.replace('Bearer ', '')
    const { data: { user }, error: userError } = await supabase.auth.getUser(token)
    if (userError || !user) throw new Error('Unauthorized')

    // Verify caller is admin
    const { data: profile } = await supabase.from('profiles').select('role').eq('id', user.id).single()
    if (!profile || profile.role !== 'admin') {
      throw new Error('Forbidden: Admins only')
    }

    const { email, password, nome } = await req.json()

    if (!email || !password || !nome) {
      throw new Error('Email, password and nome are required')
    }

    // Create the new user with email confirmed bypass
    const { data: newAuth, error: createError } = await supabase.auth.admin.createUser({
      email,
      password,
      email_confirm: true
    })

    if (createError) throw createError
    if (!newAuth.user) throw new Error('User creation failed silently')

    // Create the profile
    const { error: profileError } = await supabase.from('profiles').upsert({
      id: newAuth.user.id,
      nome,
      role: 'user',
      first_login: true
    })

    if (profileError) {
      // Rollback if possible (or just log it)
      console.error("Failed to create profile:", profileError)
      throw profileError
    }

    return new Response(JSON.stringify({ success: true, user: newAuth.user }), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      status: 200,
    })
  } catch (error) {
    return new Response(JSON.stringify({ error: error.message }), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      status: 400,
    })
  }
})
