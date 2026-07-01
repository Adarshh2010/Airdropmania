import type { SupabaseClient } from '@supabase/supabase-js'
import type { OrderRow, Profile } from '../db/types'
import {
  depositCreditedTemplate,
  kycApprovedTemplate,
  kycRejectedTemplate,
  passwordChangedTemplate,
  referralRewardTemplate,
  tradingThanksTemplate,
  welcomeTemplate,
  withdrawalCompletedTemplate,
  withdrawalRequestTemplate,
  type DepositCreditedEmailInput,
  type KycEmailInput,
  type ReferralRewardEmailInput,
  type WelcomeEmailInput,
  type WithdrawalEmailInput,
} from './templates/transactional'
import { sendTransactionalEmailSafely } from './send-email'
import type { TransactionalEmailLayoutInput } from './components/layout'

type ProfileContact = Pick<Profile, 'email' | 'full_name'> | null
type TransactionalTemplate = TransactionalEmailLayoutInput & { subject: string }

function userName(profile?: ProfileContact, fallback?: string | null) {
  return profile?.full_name?.trim() || fallback?.trim() || profile?.email?.split('@')[0] || null
}

function sendTemplate(
  event: string,
  to: string | null | undefined,
  template: TransactionalTemplate,
) {
  if (!to) {
    console.warn('[email] transactional email skipped', {
      event,
      reason: 'missing recipient email',
    })
    return Promise.resolve()
  }
  return sendTransactionalEmailSafely(event, {
    to,
    ...template,
  })
}

export function sendWelcomeEmail(input: WelcomeEmailInput) {
  return sendTemplate('welcome', input.email, welcomeTemplate(input))
}

export function sendPasswordChangedEmail(to: string, input: { name?: string | null }) {
  return sendTemplate('password_changed', to, passwordChangedTemplate(input))
}

export function sendDepositCreditedEmail(
  to: string,
  input: DepositCreditedEmailInput,
) {
  return sendTemplate('deposit_credited', to, depositCreditedTemplate(input))
}

export function sendWithdrawalRequestReceivedEmail(
  to: string,
  input: WithdrawalEmailInput,
) {
  return sendTemplate('withdrawal_request_received', to, withdrawalRequestTemplate(input))
}

export function sendWithdrawalCompletedEmail(
  to: string,
  input: WithdrawalEmailInput,
) {
  return sendTemplate('withdrawal_completed', to, withdrawalCompletedTemplate(input))
}

export function sendKycReviewedEmail(
  to: string,
  decision: 'approved' | 'rejected',
  input: KycEmailInput,
) {
  return sendTemplate(
    `kyc_${decision}`,
    to,
    decision === 'approved' ? kycApprovedTemplate(input) : kycRejectedTemplate(input),
  )
}

export function sendReferralRewardEmail(
  to: string,
  input: ReferralRewardEmailInput,
) {
  return sendTemplate('referral_reward', to, referralRewardTemplate(input))
}

export function scheduleTradingThanksEmail(
  to: string,
  input: { name?: string | null; orderId: string },
) {
  const delayMs = 30 * 60 * 1000
  const timer = setTimeout(() => {
    void sendTemplate('trading_thanks', to, tradingThanksTemplate(input))
  }, delayMs)
  if (
    typeof timer === 'object' &&
    'unref' in timer &&
    typeof timer.unref === 'function'
  ) {
    timer.unref()
  }
}

export function notifyWalletOrderCreated(params: {
  to: string | null | undefined
  profile?: ProfileContact
  order: OrderRow
}) {
  return sendWithdrawalRequestReceivedEmail(params.to ?? '', {
    name: userName(params.profile),
    orderId: params.order.id,
    usdtAmount: Number(params.order.usdt_amount),
    inrAmount: Number(params.order.inr_amount),
    rate: Number(params.order.rate),
    paymentMode: params.order.payment_mode,
    status: params.order.status,
    createdAt: params.order.created_at,
  })
}

export async function notifyDepositCreditedFromDatabase(
  supabase: SupabaseClient,
  params: {
    userId: string
    amount: number
    asset: string
    network: string
    txHash?: string | null
    creditedAt?: string | null
  },
) {
  try {
    const [profileRes, balanceRes] = await Promise.all([
      supabase
        .from('profiles')
        .select('email, full_name')
        .eq('id', params.userId)
        .maybeSingle(),
      supabase
        .from('wallet_balances')
        .select('available_balance')
        .eq('user_id', params.userId)
        .eq('asset', 'USDT')
        .maybeSingle(),
    ])

    const profile = profileRes.data as ProfileContact
    if (!profile?.email) return

    await sendDepositCreditedEmail(profile.email, {
      name: userName(profile),
      amount: params.amount,
      asset: params.asset,
      network: params.network,
      txHash: params.txHash,
      balance: Number(balanceRes.data?.available_balance ?? 0),
      creditedAt: params.creditedAt ?? new Date().toISOString(),
    })
  } catch (error) {
    console.error('[email] deposit notification lookup failed', {
      userId: params.userId,
      txHash: params.txHash,
      error: error instanceof Error ? error.message : String(error),
    })
  }
}
