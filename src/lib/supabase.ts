import { createClient } from '@supabase/supabase-js'

const url = import.meta.env.VITE_SUPABASE_URL
const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY

export const supabaseConfigured = Boolean(url && anonKey)

export const supabase =
  url && anonKey
    ? createClient(url, anonKey, {
        auth: {
          persistSession: true,
          autoRefreshToken: true,
          flowType: 'pkce',
        },
      })
    : null

export function requireSupabase() {
  if (!supabase) {
    throw new Error(
      'Supabase is not configured. Copy .env.example to .env and set VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY, then restart the dev server.',
    )
  }
  return supabase
}

type Result = { ok: true } | { ok: false; error: string }

export async function updateProfile(patch: { full_name: string }): Promise<Result> {
  const client = requireSupabase()
  const { error } = await client.auth.updateUser({ data: { full_name: patch.full_name } })
  if (error) return { ok: false, error: error.message }
  return { ok: true }
}
