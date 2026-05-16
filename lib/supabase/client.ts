import { createBrowserClient, type SupabaseClient } from '@supabase/ssr'
import { getSupabasePublicEnv } from '@/lib/supabase/env'

let browserClient: SupabaseClient | undefined

export function createClient() {
  if (browserClient) return browserClient

  const { url, anonKey } = getSupabasePublicEnv()
  browserClient = createBrowserClient(url, anonKey)
  return browserClient
}
