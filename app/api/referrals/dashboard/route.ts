import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { jsonError } from '@/lib/security/api'

export async function GET() {
  const supabase = await createClient()
  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser()

  if (userError || !user) {
    return jsonError('Authentication required.', 401)
  }

  const { data, error } = await supabase.rpc('get_referral_dashboard')
  if (error || !data) {
    return jsonError('Could not load referral dashboard.', 500)
  }

  return NextResponse.json(data)
}
