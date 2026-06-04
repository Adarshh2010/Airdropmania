import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { createOptionalServiceClient } from '@/lib/supabase/admin'
import { normalizeReferralCode } from '@/lib/referrals/config'
import {
  getClientIp,
  jsonError,
  rateLimit,
  requireSameOrigin,
} from '@/lib/security/api'

export async function POST(request: Request) {
  const originError = requireSameOrigin(request)
  if (originError) return originError

  const ipLimit = rateLimit('referral-attach-ip', getClientIp(request), {
    limit: 30,
    windowMs: 60_000,
  })
  if (ipLimit) return ipLimit

  const supabase = await createClient()
  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser()

  if (userError || !user) {
    return jsonError('Authentication required.', 401)
  }

  const userLimit = rateLimit('referral-attach-user', user.id, {
    limit: 10,
    windowMs: 60_000,
  })
  if (userLimit) return userLimit

  const service = createOptionalServiceClient()
  if (!service) {
    return jsonError('Referral service is not configured.', 503)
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
    return jsonError('Could not update referral.', 500)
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
    return jsonError('Could not update referral.', 500)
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
    return jsonError('Could not update referral.', 500)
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
