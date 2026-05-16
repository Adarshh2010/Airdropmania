'use server'

import { createClient } from '@/lib/supabase/server'
import { resolvePostAuthPath } from '@/lib/auth/redirect-path'

export async function resolvePostAuthRedirect(next?: string | null) {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user) return '/login'

  const { data: profile } = await supabase
    .from('profiles')
    .select('role')
    .eq('id', user.id)
    .maybeSingle()

  return resolvePostAuthPath(profile?.role, next)
}
