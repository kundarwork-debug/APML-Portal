import { createClient } from '@supabase/supabase-js'

const supabaseUrl = String(import.meta.env.VITE_SUPABASE_URL || '').trim()
const supabasePublishableKey = String(import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY || '').trim()

if (!supabaseUrl || !supabasePublishableKey) {
  throw new Error('APML Supabase Auth is not configured for this deployment.')
}

export const supabase = createClient(
  supabaseUrl,
  supabasePublishableKey,
  { auth: { autoRefreshToken: true, persistSession: true, detectSessionInUrl: true, flowType: 'pkce' } },
)
