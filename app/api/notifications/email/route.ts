import { after, NextResponse, type NextRequest } from 'next/server'
import { requireAdmin } from '@/lib/auth/admin'
import { formatInr } from '@/lib/db/format'
import type { OrderRow, Profile } from '@/lib/db/types'
import {
  getClientIp,
  jsonError,
  rateLimit,
  requireSameOrigin,
} from '@/lib/security/api'
import { createOptionalServiceClient } from '@/lib/supabase/admin'
import { createClient } from '@/lib/supabase/server'
import {
  scheduleTradingThanksEmail,
  sendKycReviewedEmail,
  sendPasswordChangedEmail,
  sendReferralRewardEmail,
  sendWelcomeEmail,
  sendWithdrawalCompletedEmail,
} from '@/lib/email/transactional'

const allowedTypes = new Set([
  'welcome',
  'password_changed',
  'kyc_reviewed',
  'withdrawal_completed',
  'referral_reward',
])

type EmailNotificationBody = {
  type?: string
  targetUserId?: string
  orderId?: string
  decision?: 'approved' | 'rejected'
  rejectionReason?: string
  amount?: number
  balanceAfter?: number
  payoutRequestId?: string
}

type OrderWithProfile = OrderRow & {
  profiles?: Pick<Profile, 'email' | 'full_name'> | Pick<Profile, 'email' | 'full_name'>[] | null
}

function firstProfile<T>(value: T | T[] | null | undefined): T | null {
  return Array.isArray(value) ? value[0] ?? null : value ?? null
}

function profileName(profile: Pick<Profile, 'email' | 'full_name'> | null | undefined) {
  return profile?.full_name?.trim() || profile?.email?.split('@')[0] || null
}

async function notifySelf(type: string, body: EmailNotificationBody) {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user?.email) return jsonError('Authentication required.', 401)
  const userEmail = user.email

  const { data: profile } = await supabase
    .from('profiles')
    .select('email, full_name')
    .eq('id', user.id)
    .maybeSingle()

  const name = profileName(profile)

  if (type === 'welcome') {
    after(() => {
      return sendWelcomeEmail({
        email: userEmail,
        name,
      })
    })
  }

  if (type === 'password_changed') {
    after(() => sendPasswordChangedEmail(userEmail, { name }))
  }

  if (type === 'referral_reward') {
    after(() => {
      return sendReferralRewardEmail(userEmail, {
        name,
        amount: Number(body.amount ?? 0),
        balanceAfter: body.balanceAfter,
        payoutRequestId: body.payoutRequestId,
      })
    })
  }

  return NextResponse.json({ ok: true })
}

async function notifyAdminEvent(type: string, body: EmailNotificationBody) {
  const { isAdmin } = await requireAdmin()
  if (!isAdmin) return jsonError('Admin access required.', 403)

  const service = createOptionalServiceClient()
  if (!service) {
    console.error('[email-notification] service role not configured')
    return NextResponse.json({ ok: true, skipped: true })
  }

  if (type === 'kyc_reviewed') {
    if (!body.targetUserId || !body.decision) {
      return jsonError('Missing KYC notification target.', 400)
    }

    const { data: profile, error } = await service
      .from('profiles')
      .select('email, full_name, kyc_reviewed_at, kyc_rejection_reason')
      .eq('id', body.targetUserId)
      .maybeSingle()

    if (error || !profile?.email) {
      return jsonError('KYC user not found.', 404)
    }
    const profileEmail = profile.email
    const decision = body.decision

    after(() => {
      return sendKycReviewedEmail(profileEmail, decision, {
        name: profileName(profile),
        reviewedAt: profile.kyc_reviewed_at,
        rejectionReason:
          body.rejectionReason || profile.kyc_rejection_reason || undefined,
      })
    })

    return NextResponse.json({ ok: true })
  }

  if (type === 'withdrawal_completed') {
    if (!body.orderId) return jsonError('Missing order ID.', 400)

    const { data, error } = await service
      .from('orders')
      .select('*, profiles (email, full_name)')
      .eq('id', body.orderId)
      .maybeSingle()

    if (error || !data) return jsonError('Order not found.', 404)

    const order = data as OrderWithProfile
    if (order.status !== 'completed') {
      return NextResponse.json({ ok: true, skipped: true })
    }

    const profile = firstProfile(order.profiles)
    if (profile?.email) {
      const profileEmail = profile.email
      const name = profileName(profile)
      after(async () => {
        await sendWithdrawalCompletedEmail(profileEmail, {
          name,
          orderId: order.id,
          usdtAmount: Number(order.usdt_amount),
          inrAmount: Number(order.inr_amount),
          rate: Number(order.rate),
          paymentMode: order.payment_mode,
          status: order.status,
          createdAt: order.created_at,
          completedAt: order.completed_at ?? new Date().toISOString(),
        })
        scheduleTradingThanksEmail(profileEmail, {
          name,
          orderId: order.id,
        })
      })
    }

    return NextResponse.json({
      ok: true,
      message: `Withdrawal completion email queued for ${formatInr(Number(order.inr_amount))}`,
    })
  }

  return jsonError('Unsupported notification type.', 400)
}

export async function POST(request: NextRequest) {
  const originError = requireSameOrigin(request)
  if (originError) return originError

  const ipLimit = rateLimit('email-notification-ip', getClientIp(request), {
    limit: 60,
    windowMs: 60_000,
  })
  if (ipLimit) return ipLimit

  const body = (await request.json().catch(() => null)) as EmailNotificationBody | null
  if (!body?.type || !allowedTypes.has(body.type)) {
    return jsonError('Invalid notification type.', 400)
  }

  if (
    body.type === 'welcome' ||
    body.type === 'password_changed' ||
    body.type === 'referral_reward'
  ) {
    return notifySelf(body.type, body)
  }

  return notifyAdminEvent(body.type, body)
}
