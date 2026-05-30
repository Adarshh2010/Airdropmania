import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { createOptionalServiceClient } from '@/lib/supabase/admin'
import { normalizeReferralCode } from '@/lib/referrals/config'

export async function POST(request: Request) {
  const supabase = await createClient()
  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser()

  if (userError || !user) {
    return NextResponse.json({ error: 'Authentication required.' }, { status: 401 })
  }

  const service = createOptionalServiceClient()
  if (!service) {
    return NextResponse.json(
      { error: 'Referral service is not configured.' },
      { status: 503 },
    )
  }

  const body = await request.json().catch(() => ({}))
  const referralCode = normalizeReferralCode(body?.referral_code)
  if (!referralCode) {
    return NextResponse.json({ attached: false })
  }

  const { data: currentProfile, error: currentError } = await service
    .from('profiles')
    .select('id, referred_by')
    .eq('id', user.id)
    .maybeSingle()

  if (currentError) {
    return NextResponse.json({ error: currentError.message }, { status: 500 })
  }

  if (!currentProfile || currentProfile.referred_by) {
    return NextResponse.json({ attached: false })
  }

  const { data: referrer, error: referrerError } = await service
    .from('profiles')
    .select('id')
    .eq('referral_code', referralCode)
    .maybeSingle()

  if (referrerError) {
    return NextResponse.json({ error: referrerError.message }, { status: 500 })
  }

  if (!referrer || referrer.id === user.id) {
    return NextResponse.json({ attached: false })
  }

  const { error: updateError } = await service
    .from('profiles')
    .update({ referred_by: referrer.id, updated_at: new Date().toISOString() })
    .eq('id', user.id)
    .is('referred_by', null)

  if (updateError) {
    return NextResponse.json({ error: updateError.message }, { status: 500 })
  }

  const { count } = await service
    .from('profiles')
    .select('id', { count: 'exact', head: true })
    .eq('referred_by', referrer.id)

  await service
    .from('profiles')
    .update({ total_referrals: count ?? 0, updated_at: new Date().toISOString() })
    .eq('id', referrer.id)

  return NextResponse.json({ attached: true })
}
