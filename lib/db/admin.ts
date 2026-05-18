import { createClient } from '@/lib/supabase/client'
import type { OrderRow, OrderStatus, Profile } from '@/lib/db/types'

type AdminStatsOrder = Pick<OrderRow, 'status' | 'inr_amount' | 'created_at'>

export type AdminOrder = OrderRow & {
  profiles: Pick<Profile, 'email' | 'full_name' | 'phone'> | null
}

export const PENDING_STATUSES: OrderStatus[] = [
  'draft',
  'awaiting_verification',
  'usdt_received',
  'inr_sent',
]

export type AdminStats = {
  totalUsers: number
  totalOrders: number
  pendingOrders: number
  completedVolume: number
  todayVolume: number
}

export type AdminOrderView = {
  rawId: string
  displayId: string
  status: OrderStatus
  userName: string
  email: string
  phone: string
  network: string
  usdtAmount: number
  inrAmount: number
  paymentMode: string
  txHash: string
  screenshotUrl: string | null
  createdAt: string
  createdAtLabel: string
}

function startOfTodayIso() {
  const d = new Date()
  d.setHours(0, 0, 0, 0)
  return d.toISOString()
}

export function mapAdminOrder(order: AdminOrder): AdminOrderView {
  const profile = order.profiles
  return {
    rawId: order.id,
    displayId: `TXN-${new Date(order.created_at).getFullYear()}-${order.id.replace(/-/g, '').slice(0, 6).toUpperCase()}`,
    status: order.status,
    userName:
      profile?.full_name?.trim() ||
      profile?.email?.split('@')[0] ||
      'User',
    email: profile?.email ?? '—',
    phone: profile?.phone ?? '—',
    network: order.network,
    usdtAmount: Number(order.usdt_amount),
    inrAmount: Number(order.inr_amount),
    paymentMode: order.payment_mode,
    txHash: order.transaction_hash ?? '',
    screenshotUrl: order.screenshot_url,
    createdAt: order.created_at,
    createdAtLabel: new Date(order.created_at).toLocaleString('en-IN', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    }),
  }
}

export async function fetchAdminOrders(options?: {
  statuses?: OrderStatus[]
  limit?: number
}) {
  const supabase = createClient()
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
  const todayStart = startOfTodayIso()

  const [usersRes, ordersRes] = await Promise.all([
    supabase.from('profiles').select('id', { count: 'exact', head: true }),
    supabase.from('orders').select('status, inr_amount, created_at'),
  ])

  if (usersRes.error) throw usersRes.error
  if (ordersRes.error) throw ordersRes.error

  const orders = (ordersRes.data ?? []) as AdminStatsOrder[]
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

  return {
    totalUsers: usersRes.count ?? 0,
    totalOrders: orders.length,
    pendingOrders,
    completedVolume,
    todayVolume,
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
