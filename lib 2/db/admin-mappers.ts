import type { AdminOrder } from '@/lib/db/admin-orders'
import type { OrderStatus } from '@/lib/db/types'
import {
  formatInr,
  formatOrderId,
  formatRelativeTime,
  formatUsdt,
  networkLabel,
  paymentLabel,
} from '@/lib/db/format'

export type AdminPendingCard = {
  rawId: string
  id: string
  user: { name: string; email: string; phone: string }
  amount: string
  inr: string
  chain: string
  txHash: string
  paymentMethod: {
    type: string
    name: string
    account: string
    ifsc: string
  }
  screenshot: boolean
  time: string
  status: 'awaiting' | 'review' | 'processing'
  notes: string
}

export type AdminCompletedCard = {
  rawId: string
  id: string
  user: string
  amount: string
  inr: string
  chain: string
  txHash: string
  paymentRef: string
  completedAt: string
  completedAtIso: string
  processedBy: string
}

function mapPendingStatus(
  status: OrderStatus,
): AdminPendingCard['status'] {
  if (status === 'awaiting_verification' || status === 'draft') return 'awaiting'
  if (status === 'usdt_received') return 'review'
  return 'processing'
}

export function adminOrderToPendingCard(order: AdminOrder): AdminPendingCard {
  const profile = order.profiles

  return {
    rawId: order.id,
    id: formatOrderId(order.id, order.created_at),
    user: {
      name:
        profile?.full_name?.trim() ||
        profile?.email?.split('@')[0] ||
        'User',
      email: profile?.email ?? '',
      phone: profile?.phone ?? '',
    },
    amount: formatUsdt(Number(order.usdt_amount)),
    inr: formatInr(Number(order.inr_amount)),
    chain: networkLabel(order.network),
    txHash: order.transaction_hash ?? '',
    paymentMethod: {
      type: order.payment_mode,
      name: paymentLabel(order.payment_mode),
      account: paymentLabel(order.payment_mode),
      ifsc: '',
    },
    screenshot: Boolean(order.screenshot_url),
    time: formatRelativeTime(order.created_at),
    status: mapPendingStatus(order.status),
    notes: '',
  }
}

export function adminOrderToCompletedCard(order: AdminOrder): AdminCompletedCard {
  return {
    rawId: order.id,
    id: formatOrderId(order.id, order.created_at),
    user: order.profiles?.email ?? '—',
    amount: formatUsdt(Number(order.usdt_amount)),
    inr: formatInr(Number(order.inr_amount)),
    chain: networkLabel(order.network),
    txHash: order.transaction_hash ?? '—',
    paymentRef: paymentLabel(order.payment_mode),
    completedAt: new Date(order.created_at).toLocaleString('en-IN', {
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
    }),
    completedAtIso: order.created_at,
    processedBy: 'Admin',
  }
}
