import { createClient } from '@/lib/supabase/client'
import type { DashboardStats, OrderRow } from '@/lib/db/types'

const ORDER_LIST_COLUMNS =
  'id, user_id, network, usdt_amount, inr_amount, rate, payment_mode, transaction_hash, screenshot_url, status, created_at, updated_at, completed_at, rejected_at, expires_at, admin_notes, payment_snapshot'

const inFlightOrderRequests = new Map<string, Promise<OrderRow[]>>()

export async function fetchUserOrders(userId: string, options?: { limit?: number }) {
  const cacheKey = `${userId}:${options?.limit ?? 'all'}`
  const inFlight = inFlightOrderRequests.get(cacheKey)
  if (inFlight) return inFlight

  const request = (async () => {
  const supabase = createClient()
  try {
    await supabase.rpc('expire_stale_orders')
  } catch {
    // Older databases may not have this RPC.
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
  })()

  inFlightOrderRequests.set(cacheKey, request)
  void request.finally(() => {
    if (inFlightOrderRequests.get(cacheKey) === request) {
      inFlightOrderRequests.delete(cacheKey)
    }
  })

  return request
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
