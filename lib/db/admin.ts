import { createClient } from '@/lib/supabase/client'
import type {
  OrderRow,
  OrderStatus,
  PaymentSnapshot,
  Profile,
} from '@/lib/db/types'

type AdminStatsOrder = Pick<OrderRow, 'status' | 'inr_amount' | 'created_at'>
type AdminStatsOrderWithUser = AdminStatsOrder & {
  user_id: string
  usdt_amount: number | string
  profiles: Pick<Profile, 'email' | 'full_name'> | Pick<Profile, 'email' | 'full_name'>[] | null
}

export type AdminOrder = OrderRow & {
  profiles: Pick<Profile, 'email' | 'full_name' | 'phone'> | null
}

export const PENDING_STATUSES: OrderStatus[] = [
  'draft',
  'awaiting_verification',
  'usdt_received',
  'inr_sent',
  'expired',
]

export type AdminStats = {
  totalUsers: number
  totalOrders: number
  pendingOrders: number
  completedVolume: number
  todayVolume: number
  activeUsers: number
  totalCompletedOrders: number
  averageOrderSize: number
  topUsers: Array<{
    id: string
    name: string
    email: string
    volume: number
    orders: number
  }>
}

export type AdminOrderView = {
  rawId: string
  displayId: string
  status: OrderStatus
  userId: string
  userName: string
  email: string
  phone: string
  network: string
  usdtAmount: number
  inrAmount: number
  rate: number
  paymentMode: string
  paymentSnapshot: PaymentSnapshot | null
  txHash: string
  screenshotUrl: string | null
  adminNotes: string
  createdAt: string
  createdAtLabel: string
  updatedAt: string | null
  updatedAtLabel: string
  completedAt: string | null
  completedAtLabel: string
  rejectedAt: string | null
  rejectedAtLabel: string
  isSwpOrder: boolean
  swpPlanId: string | null
}

function startOfTodayIso() {
  const d = new Date()
  d.setHours(0, 0, 0, 0)
  return d.toISOString()
}

async function expireStaleOrders() {
  const supabase = createClient()
  try {
    await supabase.rpc('expire_stale_orders')
  } catch {
    // Launch hardening migration may not be applied yet.
  }
}

function firstProfile(
  value: AdminStatsOrderWithUser['profiles'],
): Pick<Profile, 'email' | 'full_name'> | null {
  return Array.isArray(value) ? value[0] ?? null : value
}

function formatAdminDate(value?: string | null) {
  if (!value) return '—'
  return new Date(value).toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })
}

export function mapAdminOrder(order: AdminOrder): AdminOrderView {
  const profile = order.profiles
  const paymentSnapshot = order.payment_snapshot ?? null
  const swpPlanId =
    typeof paymentSnapshot?.swp_plan_id === 'string'
      ? paymentSnapshot.swp_plan_id
      : null
  const isSwpOrder =
    paymentSnapshot?.source === 'swp' ||
    Boolean(swpPlanId) ||
    (order.admin_notes ?? '').toLowerCase().includes('smart withdrawal')

  return {
    rawId: order.id,
    displayId: `TXN-${new Date(order.created_at).getFullYear()}-${order.id.replace(/-/g, '').slice(0, 6).toUpperCase()}`,
    status: order.status,
    userId: order.user_id,
    userName:
      profile?.full_name?.trim() ||
      profile?.email?.split('@')[0] ||
      'User',
    email: profile?.email ?? '—',
    phone: profile?.phone ?? '—',
    network: order.network,
    usdtAmount: Number(order.usdt_amount),
    inrAmount: Number(order.inr_amount),
    rate: Number(order.rate),
    paymentMode: order.payment_mode,
    paymentSnapshot,
    txHash: order.transaction_hash ?? '',
    screenshotUrl: order.screenshot_url,
    adminNotes: order.admin_notes ?? '—',
    createdAt: order.created_at,
    createdAtLabel: formatAdminDate(order.created_at),
    updatedAt: order.updated_at ?? null,
    updatedAtLabel: formatAdminDate(order.updated_at),
    completedAt: order.completed_at ?? null,
    completedAtLabel: formatAdminDate(order.completed_at),
    rejectedAt: order.rejected_at ?? null,
    rejectedAtLabel: formatAdminDate(order.rejected_at),
    isSwpOrder,
    swpPlanId,
  }
}

export async function fetchAdminOrders(options?: {
  statuses?: OrderStatus[]
  limit?: number
}) {
  const supabase = createClient()
  await expireStaleOrders()
  let query = supabase
    .from('orders')
    .select(
      `
      *,
      profiles (email, full_name, phone)
    `,
    )
    .order('created_at', { ascending: false })

  if (options?.statuses?.length) {
    query = query.in('status', options.statuses)
  }
  if (options?.limit) {
    query = query.limit(options.limit)
  }

  const { data, error } = await query
  if (error) throw error
  return (data ?? []) as AdminOrder[]
}

export async function fetchAdminStats(): Promise<AdminStats> {
  const supabase = createClient()
  await expireStaleOrders()
  const todayStart = startOfTodayIso()
  const activeSince = new Date(Date.now() - 15 * 24 * 60 * 60 * 1000).toISOString()

  const [usersRes, ordersRes] = await Promise.all([
    supabase.from('profiles').select('id', { count: 'exact', head: true }),
    supabase.from('orders').select('status, inr_amount, usdt_amount, user_id, created_at, profiles (email, full_name)'),
  ])

  if (usersRes.error) throw usersRes.error
  if (ordersRes.error) throw ordersRes.error

  const orders = (ordersRes.data ?? []) as unknown as AdminStatsOrderWithUser[]
  const pendingOrders = orders.filter((o) =>
    PENDING_STATUSES.includes(o.status as OrderStatus),
  ).length

  const completed = orders.filter((o) => o.status === 'completed')
  const completedVolume = completed.reduce(
    (sum: number, o: AdminStatsOrder) => sum + Number(o.inr_amount),
    0,
  )
  const todayVolume = completed
    .filter((o) => o.created_at >= todayStart)
    .reduce((sum: number, o: AdminStatsOrder) => sum + Number(o.inr_amount), 0)

  const activeUsers = new Set(
    completed
      .filter((o) => o.created_at >= activeSince)
      .map((o) => o.user_id),
  ).size
  const topUsersMap = new Map<
    string,
    { id: string; name: string; email: string; volume: number; orders: number }
  >()
  for (const order of completed) {
    const profile = firstProfile(order.profiles)
    const current = topUsersMap.get(order.user_id) ?? {
      id: order.user_id,
      name: profile?.full_name?.trim() || profile?.email?.split('@')[0] || 'User',
      email: profile?.email ?? '—',
      volume: 0,
      orders: 0,
    }
    current.volume += Number(order.inr_amount)
    current.orders += 1
    topUsersMap.set(order.user_id, current)
  }

  return {
    totalUsers: usersRes.count ?? 0,
    totalOrders: orders.length,
    pendingOrders,
    completedVolume,
    todayVolume,
    activeUsers,
    totalCompletedOrders: completed.length,
    averageOrderSize: completed.length ? completedVolume / completed.length : 0,
    topUsers: [...topUsersMap.values()]
      .sort((a, b) => b.volume - a.volume)
      .slice(0, 5),
  }
}

export async function fetchAdminUsers() {
  const supabase = createClient()
  const { data, error } = await supabase
    .from('profiles')
    .select('id, email, full_name, phone, role, created_at')
    .order('created_at', { ascending: false })

  if (error) throw error
  return (data ?? []) as Profile[]
}

export async function updateAdminOrderStatus(
  orderId: string,
  status: OrderStatus,
) {
  const supabase = createClient()
  const { data, error } = await supabase
    .from('orders')
    .update({ status })
    .eq('id', orderId)
    .select('*')
    .single()

  if (error) throw error
  return data as OrderRow
}
