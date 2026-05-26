const SUPABASE_URL = 'NEXT_PUBLIC_SUPABASE_URL'
const SUPABASE_ANON_KEY = 'NEXT_PUBLIC_SUPABASE_ANON_KEY'

function requireEnv(name: string): string {
  const value = process.env[name]
  if (!value) {
    throw new Error(
      `Missing ${name}. Copy .env.example to .env.local and set your Supabase project credentials.`,
    )
  }
  return value
}

export function getSupabaseEnv() {
  return {
    url: requireEnv(SUPABASE_URL),
    anonKey: requireEnv(SUPABASE_ANON_KEY),
  }
}
