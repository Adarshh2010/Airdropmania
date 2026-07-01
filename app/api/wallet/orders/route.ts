import { after, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import type { OrderRow, PaymentSnapshot } from '@/lib/db/types'
import { notifyWalletOrderCreated } from '@/lib/email/transactional'
import {
  getClientIp,
  jsonError,
  rateLimit,
  requireSameOrigin,
  safeErrorMessage,
} from '@/lib/security/api'

const UPI_MIN_INR = 3000
const STANDARD_PAYOUT_MIN_INR = 10000
const KYC_UNVERIFIED_DAILY_INR_LIMIT = 200_000
const KYC_VERIFIED_DAILY_INR_LIMIT = 10_000_000

function requiredText(value: unknown) {
  return typeof value === 'string' && value.trim().length > 0
}

function validatePaymentSnapshot(value: unknown, paymentMode: string): PaymentSnapshot {
  if (!value || typeof value !== 'object') {
    throw new Error('Select a valid payment method before submitting.')
  }

  const snapshot = value as PaymentSnapshot
  if (!snapshot.method) {
    throw new Error('Select a valid payment method before submitting.')
  }
  if (snapshot.method !== paymentMode) {
    throw new Error('Invalid payment details. Select the payout method again.')
  }

  if (paymentMode === 'upi') {
    if (!requiredText(snapshot.upi) || !requiredText(snapshot.account_holder)) {
      throw new Error('Invalid payment details. Add your UPI details again.')
    }
    return snapshot
  }

  if (paymentMode === 'cdm') {
    if (
      !requiredText(snapshot.bank_name) ||
      !requiredText(snapshot.account_holder) ||
      !requiredText(snapshot.account_number)
    ) {
      throw new Error('Invalid payment details. Add your CDM details again.')
    }
    return snapshot
  }

  if (
    !requiredText(snapshot.bank_name) ||
    !requiredText(snapshot.account_holder) ||
    !requiredText(snapshot.account_number) ||
    !requiredText(snapshot.ifsc)
  ) {
    throw new Error('Invalid payment details. Add your bank details again.')
  }

  return snapshot
}

function startOfTodayUtc() {
  const d = new Date()
  d.setHours(0, 0, 0, 0)
  return d.toISOString()
}

function walletOrderErrorMessage(error: unknown) {
  const fallback = 'Withdrawal could not be completed. Please retry or contact support.'
  const pg = error as {
    code?: string
    message?: string
    details?: string
    hint?: string
  }
  const raw = `${pg?.code ?? ''} ${pg?.message ?? ''} ${pg?.details ?? ''} ${pg?.hint ?? ''}`
    .toLowerCase()

  if (
    pg?.code === 'PGRST202' ||
    pg?.code === '42883' ||
    raw.includes('create_wallet_order') ||
    raw.includes('schema cache') ||
    raw.includes('function')
  ) {
    return 'Wallet order setup is updating. Please try again shortly or contact support.'
  }

  if (raw.includes('could not lock wallet balance')) {
    return 'Wallet balance is busy. Please retry in a moment.'
  }

  if (
    raw.includes('orders_network') ||
    (raw.includes('violates check constraint') && raw.includes('network'))
  ) {
    return 'Wallet withdrawal setup is updating. Please try again shortly or contact support.'
  }
  
  if (raw.includes('violates check constraint')) {
    if (raw.includes('payment_mode')) return 'Payment mode is not currently supported for wallet withdrawals.'
    if (raw.includes('status')) return 'Order status is invalid for wallet withdrawals.'
    return 'Withdrawal setup is updating. Please try again shortly or contact support.'
  }

  return safeErrorMessage(error, fallback)
}

export async function POST(request: Request) {
  const originError = requireSameOrigin(request)
  if (originError) return originError

  const ipLimit = rateLimit('wallet-order-ip', getClientIp(request), {
    limit: 30,
    windowMs: 60_000,
  })
  if (ipLimit) return ipLimit

  const supabase = await createClient()
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser()

  if (authError || !user) {
    return jsonError('Unauthorized', 401)
  }

  const userLimit = rateLimit('wallet-order-user', user.id, {
    limit: 12,
    windowMs: 60_000,
  })
  if (userLimit) return userLimit

  try {
    const body = (await request.json()) as {
      usdtAmount?: number
      inrAmount?: number
      rate?: number
      paymentMode?: string
      paymentSnapshot?: unknown
    }

    const usdtAmount = Number(body.usdtAmount)
    const inrAmount = Number(body.inrAmount)
    const rate = Number(body.rate)
    const paymentMode = String(body.paymentMode ?? '').trim()

    if (!Number.isFinite(usdtAmount) || usdtAmount <= 0) {
      throw new Error('Enter a valid USDT amount.')
    }
    if (!Number.isFinite(inrAmount) || inrAmount <= 0 || !Number.isFinite(rate) || rate <= 0) {
      throw new Error('Enter a valid order amount.')
    }
    if (paymentMode === 'upi' && inrAmount < UPI_MIN_INR) {
      throw new Error('Minimum UPI order is ₹3,000.')
    }
    if (
      (paymentMode === 'cdm' || paymentMode === 'bank') &&
      inrAmount < STANDARD_PAYOUT_MIN_INR
    ) {
      throw new Error('Minimum ₹10,000 required.')
    }
    if (paymentMode !== 'upi' && paymentMode !== 'cdm' && paymentMode !== 'bank') {
      throw new Error('Select a valid payment method before submitting.')
    }
    const paymentSnapshot = validatePaymentSnapshot(body.paymentSnapshot, paymentMode)

    const { data: profile } = await supabase
      .from('profiles')
      .select('kyc_status, email, full_name')
      .eq('id', user.id)
      .maybeSingle()

    const { data: todaysOrders, error: volumeError } = await supabase
      .from('orders')
      .select('inr_amount')
      .eq('user_id', user.id)
      .gte('created_at', startOfTodayUtc())
      .neq('status', 'rejected')

    if (volumeError) throw volumeError

    const usedToday = (todaysOrders ?? []).reduce(
      (sum, order) => sum + Number(order.inr_amount ?? 0),
      0,
    )
    const kycApproved = profile?.kyc_status === 'approved'
    const limit = kycApproved
      ? KYC_VERIFIED_DAILY_INR_LIMIT
      : KYC_UNVERIFIED_DAILY_INR_LIMIT

    if (usedToday + inrAmount > limit) {
      const remaining = Math.max(0, limit - usedToday)
      throw new Error(
        kycApproved
          ? `Daily limit exceeded. Remaining today: ₹${remaining.toLocaleString('en-IN')}.`
          : `Daily limit is ₹${limit.toLocaleString('en-IN')} without KYC approval. Remaining today: ₹${remaining.toLocaleString('en-IN')}. Complete KYC to unlock higher limits.`,
      )
    }

    const { data: order, error } = await supabase.rpc('create_wallet_order', {
      input_usdt_amount: usdtAmount,
      input_inr_amount: inrAmount,
      input_rate: rate,
      input_payment_mode: paymentMode,
      input_payment_snapshot: paymentSnapshot,
    })

    if (error) {
      console.error('[wallet-orders] create_wallet_order failed', {
        userId: user.id,
        code: error.code,
        message: error.message,
        details: error.details,
        hint: error.hint,
      })
      return jsonError(walletOrderErrorMessage(error), 400)
    }

    const { data: balance } = await supabase
      .from('wallet_balances')
      .select('available_balance')
      .eq('user_id', user.id)
      .eq('asset', 'USDT')
      .maybeSingle()

    after(() => {
      return notifyWalletOrderCreated({
        to: user.email ?? profile?.email,
        profile: profile
          ? {
              email: profile.email ?? user.email ?? '',
              full_name: profile.full_name ?? null,
            }
          : null,
        order: order as OrderRow,
      })
    })

    return NextResponse.json({
      order,
      balance: Number(balance?.available_balance ?? 0),
    })
  } catch (error) {
    console.error('[wallet-orders] request failed', {
      userId: user.id,
      error,
    })
    return jsonError(walletOrderErrorMessage(error), 400)
  }
}
