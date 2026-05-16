import type { SupabaseClient } from '@supabase/supabase-js'

export async function fetchProfileRole(
  supabase: SupabaseClient,
  userId: string,
): Promise<string | null> {
  const { data: profile } = await supabase
    .from('profiles')
    .select('role')
    .eq('id', userId)
    .maybeSingle()

  return profile?.role ?? null
}
