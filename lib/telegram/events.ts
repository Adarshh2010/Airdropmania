import type { SupabaseClient, RealtimeChannel } from '@supabase/supabase-js'
import { HEALTH_SETTINGS_KEY, type DepositMonitorHealthSnapshot } from '../wallet/deposit-event-monitor'
import {
  notifyDeposit,
  notifyHealthAlert,
  notifyOrder,
  notifySweep,
  notifyWithdrawal,
} from './send'

type Logger = Pick<Console, 'info' | 'warn' | 'error'>
type Row = Record<string, unknown>

const seenEvents = new Set<string>()
const MAX_SEEN_EVENTS = 5_000

function stringValue(value: unknown) {
  return typeof value === 'string' ? value : null
}

function numberValue(value: unknown) {
  const numeric = typeof value === 'number' ? value : Number(value)
  return Number.isFinite(numeric) ? numeric : null
}

function remember(key: string) {
  if (seenEvents.has(key)) return false
  seenEvents.add(key)
  if (seenEvents.size > MAX_SEEN_EVENTS) {
    const first = seenEvents.values().next().value
    if (first) seenEvents.delete(first)
  }
  return true
}

function eventKey(table: string, row: Row, suffix: string) {
  return `${table}:${String(row.id ?? row.tx_hash ?? row.created_at ?? Date.now())}:${suffix}`
}

function isMonitorHealth(value: unknown): value is DepositMonitorHealthSnapshot {
  if (!value || typeof value !== 'object') return false
  const candidate = value as Partial<DepositMonitorHealthSnapshot>
  return candidate.version === 1 && candidate.mode === 'event-driven' && Array.isArray(candidate.chains)
}

function onDeposit(row: Row) {
  if (row.transaction_type !== 'deposit') return
  const txHash = stringValue(row.tx_hash)
  const key = eventKey('wallet_transactions', row, txHash ?? 'deposit')
  if (!remember(key)) return

  notifyDeposit({
    amount: numberValue(row.amount) ?? String(row.amount ?? ''),
    asset: stringValue(row.asset) ?? 'USDT',
    network: stringValue(row.network) ?? 'unknown',
    user: stringValue(row.user_id),
    txHash,
    status: 'Confirmed',
    confirmedAt: stringValue(row.created_at),
  })
}

function onOrderCreated(row: Row) {
  const key = eventKey('orders', row, 'created')
  if (!remember(key)) return

  notifyOrder({
    title: '💰 Buy Order',
    orderId: stringValue(row.id),
    amount: numberValue(row.usdt_amount) ?? String(row.usdt_amount ?? ''),
    inrAmount: numberValue(row.inr_amount) ?? String(row.inr_amount ?? ''),
    network: stringValue(row.network),
    rate: numberValue(row.rate) ?? String(row.rate ?? ''),
    user: stringValue(row.user_id),
    status: stringValue(row.status),
    createdAt: stringValue(row.created_at),
  })
}

function onOrderUpdated(row: Row, oldRow: Row | null | undefined) {
  const status = stringValue(row.status)
  const oldStatus = stringValue(oldRow?.status)
  if (!status || status === oldStatus) return

  if (status === 'completed') {
    const key = eventKey('orders', row, 'completed')
    if (!remember(key)) return
    notifyWithdrawal({
      title: 'Withdrawal Completed',
      amount: numberValue(row.usdt_amount) ?? String(row.usdt_amount ?? ''),
      chain: stringValue(row.network),
      user: stringValue(row.user_id),
      txHash: stringValue(row.transaction_hash),
      status,
      at: stringValue(row.completed_at) ?? stringValue(row.updated_at),
    })
    return
  }

  if (status === 'rejected' || status === 'expired' || status === 'refund_support') {
    const key = eventKey('orders', row, status)
    if (!remember(key)) return
    notifyOrder({
      title: 'Order Cancelled',
      orderId: stringValue(row.id),
      amount: numberValue(row.usdt_amount) ?? String(row.usdt_amount ?? ''),
      inrAmount: numberValue(row.inr_amount) ?? String(row.inr_amount ?? ''),
      network: stringValue(row.network),
      user: stringValue(row.user_id),
      status,
      createdAt: stringValue(row.updated_at) ?? stringValue(row.created_at),
    })
  }
}

function onSweepUpdated(row: Row, oldRow: Row | null | undefined) {
  if (row.status !== 'completed' || oldRow?.status === 'completed') return
  const key = eventKey('treasury_sweeps', row, 'completed')
  if (!remember(key)) return

  notifySweep({
    wallet: stringValue(row.wallet_address),
    treasury: stringValue(row.treasury_address),
    amount: numberValue(row.amount) ?? String(row.amount ?? ''),
    gasUsed: numberValue(row.gas_fee) ?? String(row.gas_fee ?? ''),
    network: stringValue(row.network),
    txHash: stringValue(row.tx_hash),
    at: stringValue(row.updated_at) ?? stringValue(row.created_at),
  })
}

function onMonitorHealth(row: Row) {
  if (row.key !== HEALTH_SETTINGS_KEY || !isMonitorHealth(row.value)) return
  const health = row.value
  for (const chain of health.chains) {
    if (chain.status === 'error' || chain.status === 'stopped') {
      const key = `monitor:${chain.network}:${chain.status}:${chain.lastError ?? ''}`
      if (!remember(key)) continue
      notifyHealthAlert('Worker Offline', {
        Chain: chain.network,
        Status: chain.status,
        Error: chain.lastError,
      })
    }

    if (chain.fallbackActive || chain.status === 'fallback') {
      const key = `monitor:${chain.network}:fallback:${chain.reconnectCount}`
      if (!remember(key)) continue
      notifyHealthAlert('Fallback Activated', {
        Chain: chain.network,
        Reconnects: chain.reconnectCount,
        Queue: chain.processingQueue,
      })
    }

    if (chain.status === 'reconnecting') {
      const key = `monitor:${chain.network}:reconnecting:${chain.reconnectCount}`
      if (!remember(key)) continue
      notifyHealthAlert('WebSocket Disconnected', {
        Chain: chain.network,
        Reconnects: chain.reconnectCount,
        Error: chain.lastError,
      })
    }
  }
}

export function startTelegramEventSubscriptions(
  supabase: SupabaseClient,
  logger: Logger = console,
) {
  const channels: RealtimeChannel[] = [
    supabase
      .channel('telegram-wallet-transactions')
      .on(
        'postgres_changes',
        { event: 'INSERT', schema: 'public', table: 'wallet_transactions', filter: 'transaction_type=eq.deposit' },
        (payload) => onDeposit((payload.new ?? {}) as Row),
      ),
    supabase
      .channel('telegram-orders-insert')
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'orders' }, (payload) =>
        onOrderCreated((payload.new ?? {}) as Row),
      ),
    supabase
      .channel('telegram-orders-update')
      .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'orders' }, (payload) =>
        onOrderUpdated((payload.new ?? {}) as Row, payload.old as Row | null | undefined),
      ),
    supabase
      .channel('telegram-sweeps-update')
      .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'treasury_sweeps' }, (payload) =>
        onSweepUpdated((payload.new ?? {}) as Row, payload.old as Row | null | undefined),
      ),
    supabase
      .channel('telegram-monitor-health')
      .on(
        'postgres_changes',
        { event: 'UPDATE', schema: 'public', table: 'platform_settings', filter: `key=eq.${HEALTH_SETTINGS_KEY}` },
        (payload) => onMonitorHealth((payload.new ?? {}) as Row),
      ),
  ]

  for (const channel of channels) {
    channel.subscribe((status, error) => {
      if (status === 'SUBSCRIBED') {
        logger.info('[telegram] event subscription connected', { topic: channel.topic })
      } else if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT' || status === 'CLOSED') {
        logger.warn('[telegram] event subscription status', {
          topic: channel.topic,
          status,
          error: error?.message,
        })
      }
    })
  }

  return {
    channels,
    async stop() {
      await Promise.all(channels.map((channel) => supabase.removeChannel(channel)))
    },
  }
}
