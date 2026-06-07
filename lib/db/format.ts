import type { OrderRow, OrderStatus, UiTransaction } from '@/lib/db/types'

const NETWORK_LABELS: Record<string, string> = {
  trc20: 'TRC20',
  bep20: 'BEP20',
  erc20: 'ERC20',
  sol: 'SOL',
  base: 'BASE USDC',
  wallet: 'AMOTCX Wallet',
}

const PAYMENT_LABELS: Record<string, string> = {
  cdm: 'CDM - Cash Deposit Machine',
  bank: 'Bank Transfer',
  upi: 'UPI',
}

export function formatInr(amount: number) {
  return `₹${amount.toLocaleString('en-IN', {
    maximumFractionDigits: 2,
    minimumFractionDigits: 2,
  })}`
}

export function formatInrCompact(amount: number) {
  if (amount >= 100000) {
    return `₹${(amount / 100000).toFixed(2)}L`
  }
  if (amount >= 1000) {
    return `₹${(amount / 1000).toFixed(1)}K`
  }
  return formatInr(amount)
}

export function formatUsdt(amount: number) {
  const formatted = amount.toLocaleString('en-IN', {
    maximumFractionDigits: 4,
    minimumFractionDigits: 0,
  })
  return `${formatted} USDT`
}

export function formatUsd(amount: number) {
  return `$${amount.toLocaleString('en-US', {
    maximumFractionDigits: 2,
    minimumFractionDigits: 2,
  })}`
}

export function formatUsdCompact(amount: number) {
  if (amount >= 1000000) {
    return `$${(amount / 1000000).toFixed(2)}M`
  }
  if (amount >= 1000) {
    return `$${(amount / 1000).toFixed(1)}K`
  }
  return formatUsd(amount)
}

export function formatOrderId(id: string, createdAt: string) {
  const year = new Date(createdAt).getFullYear()
  const short = id.replace(/-/g, '').slice(0, 6).toUpperCase()
  return `TXN-${year}-${short}`
}

export function formatDateTime(iso: string) {
  const d = new Date(iso)
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`
}

export function formatDate(iso: string) {
  return new Date(iso).toISOString().slice(0, 10)
}

export function formatRelativeTime(iso: string) {
  const diffMs = Date.now() - new Date(iso).getTime()
  const minutes = Math.floor(diffMs / 60000)
  if (minutes < 1) return 'Just now'
  if (minutes < 60) return `${minutes} min${minutes === 1 ? '' : 's'} ago`
  const hours = Math.floor(minutes / 60)
  if (hours < 24) return `${hours} hour${hours === 1 ? '' : 's'} ago`
  const days = Math.floor(hours / 24)
  return `${days} day${days === 1 ? '' : 's'} ago`
}

export function networkLabel(network: string) {
  return NETWORK_LABELS[network] ?? network.toUpperCase()
}

export function paymentLabel(mode: string) {
  return (
    PAYMENT_LABELS[mode] ??
    `${mode}`.replace(/^\w/, (c) => c.toUpperCase())
  )
}

export function maskAccountNumber(accountNumber: string) {
  if (accountNumber.length <= 4) return accountNumber
  return `****${accountNumber.slice(-4)}`
}

export function truncateHash(hash: string) {
  if (hash.length <= 12) return hash
  return `${hash.slice(0, 6)}...${hash.slice(-4)}`
}

export function getActiveStep(status: OrderStatus): number {
  switch (status) {
    case 'awaiting_verification':
      return 0
    case 'usdt_received':
      return 1
    case 'inr_sent':
      return 2
    case 'completed':
      return 3
    case 'expired':
      return -1
    default:
      return -1
  }
}

export function toDashboardStatus(
  status: OrderStatus,
): 'completed' | 'processing' | 'awaiting' | 'failed' {
  if (status === 'completed') return 'completed'
  if (status === 'refund_support' || status === 'rejected' || status === 'expired') return 'failed'
  if (status === 'awaiting_verification' || status === 'draft') return 'awaiting'
  return 'processing'
}

export function orderToUiTransaction(order: OrderRow): UiTransaction {
  const network = NETWORK_LABELS[order.network] ?? order.network.toUpperCase()
  const payment =
    PAYMENT_LABELS[order.payment_mode] ??
    `${order.payment_mode}`.replace(/^\w/, (c) => c.toUpperCase())

  return {
    id: formatOrderId(order.id, order.created_at),
    amount: formatUsdt(Number(order.usdt_amount)),
    inr: formatInr(Number(order.inr_amount)),
    status: order.status,
    date: formatDateTime(order.created_at),
    chain: network,
    txHash: order.transaction_hash
      ? truncateHash(order.transaction_hash)
      : '—',
    paymentMethod: payment,
    activeStep: getActiveStep(order.status),
  }
}

export function getInitials(name: string, email: string) {
  const source = name.trim() || email
  const parts = source.split(/\s+/).filter(Boolean)
  if (parts.length >= 2) {
    return `${parts[0][0]}${parts[1][0]}`.toUpperCase()
  }
  return source.slice(0, 2).toUpperCase()
}

export function getFirstName(name: string, email: string) {
  const trimmed = name.trim()
  if (trimmed) return trimmed.split(/\s+/)[0]
  return email.split('@')[0]
}
