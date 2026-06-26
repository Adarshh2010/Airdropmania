import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { createOptionalServiceClient } from '@/lib/supabase/admin'
import { normalizeReferralCode } from '@/lib/referrals/config'
import { attachReferralCodeForUser } from '@/lib/referrals/attach'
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

  try {
    const attached = await attachReferralCodeForUser(service, user.id, referralCode)
    return NextResponse.json({ attached })
  } catch {
    return jsonError('Could not update referral.', 500)
  }
}
