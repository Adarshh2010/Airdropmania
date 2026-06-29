import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import type { PaymentSnapshot } from '@/lib/db/types'
import {
  getClientIp,
  hashForLog,
  jsonError,
  rateLimit,
  requireSameOrigin,
  safeErrorMessage,
} from '@/lib/security/api'

const UPI_MIN_INR = 3000
const STANDARD_PAYOUT_MIN_INR = 10000
const KYC_UNVERIFIED_DAILY_INR_LIMIT = 200_000
const KYC_VERIFIED_DAILY_INR_LIMIT = 10_000_000
const PAYMENT_MODE_ALIASES: Record<string, 'upi' | 'cdm' | 'bank'> = {
  upi: 'upi',
  cdm: 'cdm',
  cash: 'cdm',
  cash_deposit: 'cdm',
  cashdeposit: 'cdm',
  'cash deposit': 'cdm',
  'cash deposit (cdm)': 'cdm',
  bank: 'bank',
  bank_transfer: 'bank',
  banktransfer: 'bank',
  'bank transfer': 'bank',
}

type ValidationTraceEntry = {
  validation: string
  input: unknown
  expected: unknown
  actual: unknown
  passed: boolean
  reason: string
}

class ValidationFailure extends Error {
  constructor(
    message: string,
    readonly trace: ValidationTraceEntry[],
  ) {
    super(message)
    this.name = 'ValidationFailure'
  }
}

function requiredText(value: unknown) {
  return typeof value === 'string' && value.trim().length > 0
}

function normalizeText(value: unknown) {
  return typeof value === 'string' ? value.trim() : ''
}

function normalizeAccountNumber(value: unknown) {
  return normalizeText(value).replace(/\s+/g, '')
}

function normalizePaymentMode(value: unknown) {
  const raw = normalizeText(value).toLowerCase()
  return PAYMENT_MODE_ALIASES[raw] ?? PAYMENT_MODE_ALIASES[raw.replace(/[-\s]+/g, '_')] ?? raw
}

function snapshotLogValue(value: unknown) {
  if (!value || typeof value !== 'object') return { type: typeof value }
  const snapshot = value as PaymentSnapshot
  const accountNumber = normalizeAccountNumber(snapshot.account_number)
  return {
    method: typeof snapshot.method === 'string' ? snapshot.method : null,
    hasBankName: requiredText(snapshot.bank_name),
    hasAccountHolder: requiredText(snapshot.account_holder),
    hasAccountNumber: accountNumber.length > 0,
    accountLast4: accountNumber ? accountNumber.slice(-4) : null,
    accountHash: accountNumber ? hashForLog(accountNumber) : null,
    hasIfsc: requiredText(snapshot.ifsc),
    hasUpi: requiredText(snapshot.upi),
    upiHash: requiredText(snapshot.upi) ? hashForLog(snapshot.upi) : null,
  }
}

function recordValidation(
  trace: ValidationTraceEntry[],
  entry: Omit<ValidationTraceEntry, 'passed'> & { passed?: boolean },
) {
  trace.push({
    ...entry,
    passed: entry.passed ?? true,
  })
}

function failValidation(
  trace: ValidationTraceEntry[],
  entry: Omit<ValidationTraceEntry, 'passed'>,
  message: string,
): never {
  recordValidation(trace, { ...entry, passed: false })
  throw new ValidationFailure(message, trace)
}

function validatePaymentSnapshot(
  value: unknown,
  paymentMode: string,
  trace: ValidationTraceEntry[],
): PaymentSnapshot {
  const logValue = snapshotLogValue(value)
  if (!value || typeof value !== 'object') {
    failValidation(
      trace,
      {
        validation: 'paymentSnapshot.object',
        input: logValue,
        expected: 'object',
        actual: typeof value,
        reason: 'paymentSnapshot is missing or not an object',
      },
      'Select a valid payment method before submitting.',
    )
  }

  const snapshot = { ...(value as PaymentSnapshot) }
  snapshot.method = normalizePaymentMode(snapshot.method)
  snapshot.bank_name = normalizeText(snapshot.bank_name) || null
  snapshot.account_holder = normalizeText(snapshot.account_holder) || null
  snapshot.account_number = normalizeAccountNumber(snapshot.account_number) || null
  snapshot.ifsc = normalizeText(snapshot.ifsc).toUpperCase() || null
  snapshot.upi = normalizeText(snapshot.upi).toLowerCase() || null
  snapshot.upi_qr_url = normalizeText(snapshot.upi_qr_url) || null

  if (!snapshot.method) {
    failValidation(
      trace,
      {
        validation: 'paymentSnapshot.method.present',
        input: logValue,
        expected: 'method present',
        actual: snapshot.method,
        reason: 'snapshot.method is empty',
      },
      'Select a valid payment method before submitting.',
    )
  }
  if (snapshot.method !== paymentMode) {
    failValidation(
      trace,
      {
        validation: 'paymentSnapshot.method.matchesPaymentMode',
        input: logValue,
        expected: paymentMode,
        actual: snapshot.method,
        reason: 'snapshot.method does not match normalized paymentMode',
      },
      'Invalid payment details. Select the payout method again.',
    )
  }
  recordValidation(trace, {
    validation: 'paymentSnapshot.method.matchesPaymentMode',
    input: logValue,
    expected: paymentMode,
    actual: snapshot.method,
    reason: 'snapshot method matches normalized paymentMode',
  })

  if (paymentMode === 'upi') {
    if (!requiredText(snapshot.upi) || !requiredText(snapshot.account_holder)) {
      failValidation(
        trace,
        {
          validation: 'paymentSnapshot.upi.requiredFields',
          input: logValue,
          expected: 'upi and account_holder present',
          actual: {
            hasUpi: requiredText(snapshot.upi),
            hasAccountHolder: requiredText(snapshot.account_holder),
          },
          reason: 'UPI snapshot is missing required fields',
        },
        'Invalid payment details. Add your UPI details again.',
      )
    }
    recordValidation(trace, {
      validation: 'paymentSnapshot.upi.requiredFields',
      input: logValue,
      expected: 'upi and account_holder present',
      actual: {
        hasUpi: true,
        hasAccountHolder: true,
      },
      reason: 'UPI snapshot has required fields',
    })
    return snapshot
  }

  if (paymentMode === 'cdm') {
    if (
      !requiredText(snapshot.bank_name) ||
      !requiredText(snapshot.account_holder) ||
      !requiredText(snapshot.account_number)
    ) {
      failValidation(
        trace,
        {
          validation: 'paymentSnapshot.cdm.requiredFields',
          input: logValue,
          expected: 'bank_name, account_holder, account_number present',
          actual: {
            hasBankName: requiredText(snapshot.bank_name),
            hasAccountHolder: requiredText(snapshot.account_holder),
            hasAccountNumber: requiredText(snapshot.account_number),
          },
          reason: 'CDM snapshot is missing required fields',
        },
        'Invalid payment details. Add your CDM details again.',
      )
    }
    recordValidation(trace, {
      validation: 'paymentSnapshot.cdm.requiredFields',
      input: logValue,
      expected: 'bank_name, account_holder, account_number present',
      actual: {
        hasBankName: true,
        hasAccountHolder: true,
        hasAccountNumber: true,
      },
      reason: 'CDM snapshot has required fields',
    })
    return snapshot
  }

  if (
    !requiredText(snapshot.bank_name) ||
    !requiredText(snapshot.account_holder) ||
    !requiredText(snapshot.account_number) ||
    !requiredText(snapshot.ifsc)
  ) {
    failValidation(
      trace,
      {
        validation: 'paymentSnapshot.bank.requiredFields',
        input: logValue,
        expected: 'bank_name, account_holder, account_number, ifsc present',
        actual: {
          hasBankName: requiredText(snapshot.bank_name),
          hasAccountHolder: requiredText(snapshot.account_holder),
          hasAccountNumber: requiredText(snapshot.account_number),
          hasIfsc: requiredText(snapshot.ifsc),
        },
        reason: 'bank snapshot is missing required fields',
      },
      'Invalid payment details. Add your bank details again.',
    )
  }
  recordValidation(trace, {
    validation: 'paymentSnapshot.bank.requiredFields',
    input: logValue,
    expected: 'bank_name, account_holder, account_number, ifsc present',
    actual: {
      hasBankName: true,
      hasAccountHolder: true,
      hasAccountNumber: true,
      hasIfsc: true,
    },
    reason: 'bank snapshot has required fields',
  })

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
    const validationTrace: ValidationTraceEntry[] = []

    const usdtAmount = Number(body.usdtAmount)
    const inrAmount = Number(body.inrAmount)
    const rate = Number(body.rate)
    const rawPaymentMode = String(body.paymentMode ?? '').trim()
    const paymentMode = normalizePaymentMode(rawPaymentMode)

    if (!Number.isFinite(usdtAmount) || usdtAmount <= 0) {
      failValidation(
        validationTrace,
        {
          validation: 'amount.usdt.positiveNumber',
          input: body.usdtAmount,
          expected: 'number > 0',
          actual: body.usdtAmount,
          reason: 'USDT amount is missing, non-numeric, or not positive',
        },
        'Enter a valid USDT amount.',
      )
    }
    recordValidation(validationTrace, {
      validation: 'amount.usdt.positiveNumber',
      input: body.usdtAmount,
      expected: 'number > 0',
      actual: usdtAmount,
      reason: 'USDT amount is valid',
    })
    if (!Number.isFinite(inrAmount) || inrAmount <= 0 || !Number.isFinite(rate) || rate <= 0) {
      failValidation(
        validationTrace,
        {
          validation: 'amount.inrAndRate.positiveNumbers',
          input: { inrAmount: body.inrAmount, rate: body.rate },
          expected: 'inrAmount > 0 and rate > 0',
          actual: { inrAmount, rate },
          reason: 'INR amount or rate is missing, non-numeric, or not positive',
        },
        'Enter a valid order amount.',
      )
    }
    recordValidation(validationTrace, {
      validation: 'amount.inrAndRate.positiveNumbers',
      input: { inrAmount: body.inrAmount, rate: body.rate },
      expected: 'inrAmount > 0 and rate > 0',
      actual: { inrAmount, rate },
      reason: 'INR amount and rate are valid',
    })
    if (paymentMode === 'upi' && inrAmount < UPI_MIN_INR) {
      failValidation(
        validationTrace,
        {
          validation: 'amount.upi.minimumInr',
          input: inrAmount,
          expected: `>= ${UPI_MIN_INR}`,
          actual: inrAmount,
          reason: 'UPI INR amount is below minimum',
        },
        'Minimum UPI order is ₹3,000.',
      )
    }
    if (paymentMode === 'upi') {
      recordValidation(validationTrace, {
        validation: 'amount.upi.minimumInr',
        input: inrAmount,
        expected: `>= ${UPI_MIN_INR}`,
        actual: inrAmount,
        reason: 'UPI INR minimum satisfied',
      })
    }
    if (
      (paymentMode === 'cdm' || paymentMode === 'bank') &&
      inrAmount < STANDARD_PAYOUT_MIN_INR
    ) {
      failValidation(
        validationTrace,
        {
          validation: 'amount.standardPayout.minimumInr',
          input: inrAmount,
          expected: `>= ${STANDARD_PAYOUT_MIN_INR}`,
          actual: inrAmount,
          reason: 'CDM/bank INR amount is below minimum',
        },
        'Minimum ₹10,000 required.',
      )
    }
    if (paymentMode === 'cdm' || paymentMode === 'bank') {
      recordValidation(validationTrace, {
        validation: 'amount.standardPayout.minimumInr',
        input: inrAmount,
        expected: `>= ${STANDARD_PAYOUT_MIN_INR}`,
        actual: inrAmount,
        reason: 'CDM/bank INR minimum satisfied',
      })
    }
    if (paymentMode !== 'upi' && paymentMode !== 'cdm' && paymentMode !== 'bank') {
      failValidation(
        validationTrace,
        {
          validation: 'paymentMode.supported',
          input: rawPaymentMode,
          expected: ['upi', 'cdm', 'bank'],
          actual: paymentMode,
          reason: 'paymentMode is not supported after alias normalization',
        },
        'Select a valid payment method before submitting.',
      )
    }
    recordValidation(validationTrace, {
      validation: 'paymentMode.supported',
      input: rawPaymentMode,
      expected: ['upi', 'cdm', 'bank'],
      actual: paymentMode,
      reason: 'paymentMode is supported',
    })
    const paymentSnapshot = validatePaymentSnapshot(body.paymentSnapshot, paymentMode, validationTrace)

    const { data: profile } = await supabase
      .from('profiles')
      .select('kyc_status')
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
      failValidation(
        validationTrace,
        {
          validation: 'dailyLimit.inr',
          input: { usedToday, requested: inrAmount, kycApproved },
          expected: `usedToday + requested <= ${limit}`,
          actual: usedToday + inrAmount,
          reason: 'daily INR limit would be exceeded',
        },
        kycApproved
          ? `Daily limit exceeded. Remaining today: ₹${remaining.toLocaleString('en-IN')}.`
          : `Daily limit is ₹${limit.toLocaleString('en-IN')} without KYC approval. Remaining today: ₹${remaining.toLocaleString('en-IN')}. Complete KYC to unlock higher limits.`,
      )
    }
    recordValidation(validationTrace, {
      validation: 'dailyLimit.inr',
      input: { usedToday, requested: inrAmount, kycApproved },
      expected: `usedToday + requested <= ${limit}`,
      actual: usedToday + inrAmount,
      reason: 'daily INR limit satisfied',
    })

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
        validations: validationTrace,
      })
      return jsonError(walletOrderErrorMessage(error), 400)
    }

    const { data: balance } = await supabase
      .from('wallet_balances')
      .select('available_balance')
      .eq('user_id', user.id)
      .eq('asset', 'USDT')
      .maybeSingle()

    return NextResponse.json({
      order,
      balance: Number(balance?.available_balance ?? 0),
    })
  } catch (error) {
    if (error instanceof ValidationFailure) {
      console.warn('[wallet-orders] validation failed', {
        userId: user.id,
        failedValidation: error.trace.at(-1)?.validation,
        validations: error.trace,
      })
    }
    console.error('[wallet-orders] request failed', {
      userId: user.id,
      error,
    })
    return jsonError(walletOrderErrorMessage(error), 400)
  }
}
