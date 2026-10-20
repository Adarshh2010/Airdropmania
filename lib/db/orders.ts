import { createClient } from '@/lib/supabase/client'
import { assertWithinDailyInrLimit } from '@/lib/db/kyc'
import { fetchProfile } from '@/lib/db/profiles'
import type {
  DashboardStats,
  KycStatus,
  OrderRow,
  PaymentSnapshot,
} from '@/lib/db/types'

const TX_HASH_PATTERN = /^[A-Za-z0-9]+$/
const UPI_MIN_INR = 3000
const STANDARD_PAYOUT_MIN_INR = 10000
const ORDER_LIST_COLUMNS =
  'id, user_id, network, usdt_amount, inr_amount, rate, payment_mode, transaction_hash, screenshot_url, status, created_at, updated_at, completed_at, rejected_at, expires_at, admin_notes, payment_snapshot'

function normalizeTransactionHash(value: string) {
  const trimmed = value.trim()
  if (trimmed.length < 64) {
    throw new Error('Enter correct tx. hash')
  }
  if (trimmed.length > 128) {
    throw new Error('Transaction hash must be 128 characters or less.')
  }
  if (!TX_HASH_PATTERN.test(trimmed)) {
    throw new Error('Transaction hash can contain letters and numbers only.')
  }
  return trimmed
}

export function describeOrderSubmitError(err: unknown): string {
  if (err instanceof Error) {
    if (
      err.message.includes('Supabase is not configured') ||
      err.message.includes('NEXT_PUBLIC_SUPABASE')
    ) {
      return err.message
    }
    if (err.message.includes('JWT') || err.message.includes('session')) {
      return 'Your session expired. Please log in again and retry.'
    }
    if (err.message.includes('Daily limit') || err.message.includes('KYC')) {
      return err.message
    }
  }

  const pg = err as { code?: string; message?: string; details?: string }
  if (pg?.code === '23503') {
    return 'Your profile is not set up yet. Log out, sign in again, then retry.'
  }
  if (pg?.code === '42501') {
    return 'You do not have permission to create orders. Contact support.'
  }
  if (pg?.code === '23505') {
    return 'This transaction hash has already been submitted.'
  }
  if (pg?.message) return pg.message

  return 'Could not save your order. Check your connection and try again.'
}

export async function fetchUserOrders(userId: string, options?: { limit?: number }) {
  const supabase = createClient()
  try {
    await supabase.rpc('expire_stale_orders')
  } catch {
    // Older databases may not have the launch hardening RPC yet.
  }
  let query = supabase
    .from('orders')
    .select(ORDER_LIST_COLUMNS)
    .eq('user_id', userId)
    .order('created_at', { ascending: false })

  if (options?.limit) query = query.limit(options.limit)

  const { data, error } = await query

  if (error) throw error
  return (data ?? []) as OrderRow[]
}

export async function createOrder(input: {
  userId: string
  usdtAmount: number
  inrAmount: number
  rate: number
  paymentMode: string
  network: string
  transactionHash: string
  screenshotUrl?: string
  kycStatus?: KycStatus
  expiresAt?: string
  paymentSnapshot?: PaymentSnapshot
}) {
  const transactionHash = normalizeTransactionHash(input.transactionHash)
  if (input.paymentMode === 'upi' && input.inrAmount < UPI_MIN_INR) {
    throw new Error('Minimum UPI order is ₹3,000.')
  }
  if (
    (input.paymentMode === 'cdm' || input.paymentMode === 'bank') &&
    input.inrAmount < STANDARD_PAYOUT_MIN_INR
  ) {
    throw new Error('Minimum ₹10,000 required.')
  }

  const profile =
    input.kycStatus !== undefined
      ? { kyc_status: input.kycStatus }
      : await fetchProfile(input.userId).catch(() => null)

  await assertWithinDailyInrLimit(
    input.userId,
    input.inrAmount,
    profile?.kyc_status ?? 'none',
  )

  const supabase = createClient()

  const { data, error } = await supabase
    .from('orders')
    .insert({
      user_id: input.userId,
      usdt_amount: input.usdtAmount,
      inr_amount: input.inrAmount,
      rate: input.rate,
      payment_mode: input.paymentMode,
      network: input.network,
      transaction_hash: transactionHash,
      screenshot_url: input.screenshotUrl ?? null,
      expires_at:
        input.expiresAt ?? new Date(Date.now() + 15 * 60 * 1000).toISOString(),
      payment_snapshot: input.paymentSnapshot ?? null,
      status: 'awaiting_verification',
    })
    .select('*')
    .single()

  if (error) throw error
  return data as OrderRow
}

export function computeDashboardStats(
  orders: OrderRow[],
  currentRate: number,
): DashboardStats {
  const completed = orders.filter((o) => o.status === 'completed')
  const pending = orders.filter((o) =>
    ['awaiting_verification', 'usdt_received', 'inr_sent', 'draft'].includes(
      o.status,
    ),
  )

  const totalVolume = completed.reduce(
    (sum, o) => sum + Number(o.inr_amount),
    0,
  )

  return {
    totalVolume,
    pendingCount: pending.length,
    completedCount: completed.length,
    currentRate,
  }
}
