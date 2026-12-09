import { createClient } from '@supabase/supabase-js'

const supabaseUrl = import.meta.env.VITE_AI_SUPABASE_URL
const supabasePublishableKey = import.meta.env.VITE_AI_SUPABASE_PUBLISHABLE_KEY

export const aiSupabaseConfigured = Boolean(supabaseUrl && supabasePublishableKey)

export const aiSupabase = aiSupabaseConfigured
  ? createClient(supabaseUrl, supabasePublishableKey, {
      auth: {
        autoRefreshToken: true,
        persistSession: true,
        detectSessionInUrl: true,
        storageKey: 'apml-ai-auth-session'
      }
    })
  : null
