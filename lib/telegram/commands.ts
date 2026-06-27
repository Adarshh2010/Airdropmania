import type { SupabaseClient } from '@supabase/supabase-js'
import { HEALTH_SETTINGS_KEY, type DepositMonitorHealthSnapshot } from '../wallet/deposit-event-monitor'
import {
  commandHelpTemplate,
  escapeHtml,
  formatAmount,
  formatInr,
  formatUsd,
  formatUtc,
  lines,
} from './templates'
import { getTelegramNotificationQueueSize } from './send'

type Row = Record<string, unknown>
type CountResult = { count: number; available: boolean; error?: string }

const DAY_MS = 24 * 60 * 60 * 1000

function cleanError(error: unknown) {
  return (error instanceof Error ? error.message : String(error || '')).slice(0, 140)
}

function startOfUtcDay(date = new Date()) {
  return new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate())).toISOString()
}

function isoAgo(ms: number) {
  return new Date(Date.now() - ms).toISOString()
}

function numberValue(value: unknown) {
  const numeric = typeof value === 'number' ? value : Number(value)
  return Number.isFinite(numeric) ? numeric : 0
}

function stringValue(value: unknown) {
  return typeof value === 'string' ? value : null
}

function isMonitorHealth(value: unknown): value is DepositMonitorHealthSnapshot {
  if (!value || typeof value !== 'object') return false
  const candidate = value as Partial<DepositMonitorHealthSnapshot>
  return candidate.version === 1 && candidate.mode === 'event-driven' && Array.isArray(candidate.chains)
}

async function countRows(
  supabase: SupabaseClient,
  table: string,
  apply?: (query: any) => any,
): Promise<CountResult> {
  try {
    let query = supabase.from(table).select('id', { count: 'exact', head: true })
    if (apply) query = apply(query)
    const { count, error } = await query
    if (error) throw error
    return { count: count ?? 0, available: true }
  } catch (error) {
    return { count: 0, available: false, error: cleanError(error) }
  }
}

async function fetchRows(
  supabase: SupabaseClient,
  table: string,
  columns: string,
  apply?: (query: any) => any,
) {
  try {
    let query = supabase.from(table).select(columns)
    if (apply) query = apply(query)
    const { data, error } = await query
    if (error) throw error
    return { rows: (Array.isArray(data) ? data : []) as unknown as Row[], available: true }
  } catch (error) {
    return { rows: [] as Row[], available: false, error: cleanError(error) }
  }
}

async function fetchMonitorHealth(supabase: SupabaseClient) {
  try {
    const { data, error } = await supabase
      .from('platform_settings')
      .select('value, updated_at')
      .eq('key', HEALTH_SETTINGS_KEY)
      .maybeSingle()
    if (error) throw error
    return isMonitorHealth(data?.value) ? data.value : null
  } catch {
    return null
  }
}

async function dbLatencyMs(supabase: SupabaseClient) {
  const start = performance.now()
  const { error } = await supabase.from('profiles').select('id', { count: 'exact', head: true }).limit(1)
  return { latencyMs: Math.max(0, Math.round(performance.now() - start)), ok: !error, error: error?.message }
}

function unavailableSuffix(result: CountResult) {
  return result.available ? '' : ' (unavailable)'
}

function commandName(text: string) {
  return text.trim().split(/\s+/)[0]?.split('@')[0].toLowerCase() || '/help'
}

export async function handleTelegramCommand(supabase: SupabaseClient, text: string) {
  switch (commandName(text)) {
    case '/start':
    case '/help':
      return commandHelpTemplate()
    case '/status':
      return statusCommand(supabase)
    case '/balance':
      return balanceCommand(supabase)
    case '/wallets':
      return walletsCommand(supabase)
    case '/orders':
      return ordersCommand(supabase)
    case '/users':
      return usersCommand(supabase)
    case '/deposits':
      return depositsCommand(supabase)
    case '/withdrawals':
      return withdrawalsCommand(supabase)
    case '/revenue':
      return revenueCommand(supabase)
    case '/health':
      return healthCommand(supabase)
    case '/version':
      return versionCommand()
    case '/stats':
      return statsCommand(supabase)
    default:
      return commandHelpTemplate()
  }
}

async function statusCommand(supabase: SupabaseClient) {
  const [health, db, users, pendingOrders, pendingDeposits] = await Promise.all([
    fetchMonitorHealth(supabase),
    dbLatencyMs(supabase),
    countRows(supabase, 'profiles'),
    countRows(supabase, 'orders', (query) => query.in('status', ['draft', 'awaiting_verification', 'usdt_received', 'inr_sent'])),
    countRows(supabase, 'deposit_requests', (query) => query.eq('status', 'pending')),
  ])

  const wsStatus = health?.chains.map((chain) => `${chain.network}: ${chain.status}`).join(', ') ?? 'unknown'
  return lines([
    '<b>AMOTCX Status</b>',
    `<b>WebSocket:</b>\n${escapeHtml(wsStatus)}`,
    `<b>Workers:</b>\n${escapeHtml(health?.status ?? 'unknown')}`,
    `<b>Database:</b>\n${db.ok ? `healthy (${db.latencyMs} ms)` : `offline (${escapeHtml(db.error)})`}`,
    `<b>Queue:</b>\n${health?.totals.processingQueue ?? getTelegramNotificationQueueSize()} pending`,
    `<b>Health:</b>\n${health ? `updated ${formatUtc(health.updatedAt)}` : 'not reported'}`,
    `<b>Users:</b>\n${users.count}${unavailableSuffix(users)}`,
    `<b>Pending orders:</b>\n${pendingOrders.count}${unavailableSuffix(pendingOrders)}`,
    `<b>Pending deposits:</b>\n${pendingDeposits.count}${unavailableSuffix(pendingDeposits)}`,
  ])
}

async function balanceCommand(supabase: SupabaseClient) {
  const [balances, addresses, sweeps] = await Promise.all([
    fetchRows(supabase, 'wallet_balances', 'asset, available_balance'),
    fetchRows(supabase, 'user_deposit_addresses', 'network, is_active'),
    fetchRows(supabase, 'treasury_sweeps', 'network, token, amount, status'),
  ])

  const totalAvailable = balances.rows.reduce((sum, row) => sum + numberValue(row.available_balance), 0)
  const walletCounts = new Map<string, number>()
  addresses.rows.forEach((row) => {
    const network = stringValue(row.network) ?? 'unknown'
    walletCounts.set(network, (walletCounts.get(network) ?? 0) + 1)
  })

  const sweptByNetwork = new Map<string, number>()
  sweeps.rows
    .filter((row) => row.status === 'completed')
    .forEach((row) => {
      const network = stringValue(row.network) ?? 'unknown'
      sweptByNetwork.set(network, (sweptByNetwork.get(network) ?? 0) + numberValue(row.amount))
    })

  const chainLines = Array.from(walletCounts.entries())
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([network, count]) => {
      const swept = sweptByNetwork.get(network) ?? 0
      return `${escapeHtml(network.toUpperCase())}: ${count} wallets, swept ${formatAmount(swept, 'USDT')}`
    })

  return lines([
    '<b>Wallet Balance Overview</b>',
    `<b>User wallet ledger:</b>\n${formatAmount(totalAvailable, 'USDT')}`,
    `<b>Grand Total USD:</b>\n${formatUsd(totalAvailable)}`,
    `<b>HD child wallets:</b>\n${chainLines.length ? chainLines.join('\n') : 'No wallet rows found'}`,
    `<b>Treasury sweeps:</b>\n${formatAmount(Array.from(sweptByNetwork.values()).reduce((sum, value) => sum + value, 0), 'USDT')} completed`,
    '<i>Read-only DB view. On-chain treasury balance requires configured chain RPC treasury addresses.</i>',
  ])
}

async function walletsCommand(supabase: SupabaseClient) {
  const [total, active, balances, addresses] = await Promise.all([
    countRows(supabase, 'user_deposit_addresses'),
    countRows(supabase, 'user_deposit_addresses', (query) => query.eq('is_active', true)),
    fetchRows(supabase, 'wallet_balances', 'available_balance'),
    fetchRows(supabase, 'user_deposit_addresses', 'id, network, is_active'),
  ])

  const fundedUsers = balances.rows.filter((row) => numberValue(row.available_balance) > 0).length
  const emptyUsers = balances.rows.filter((row) => numberValue(row.available_balance) <= 0).length
  const byNetwork = new Map<string, number>()
  addresses.rows.forEach((row) => {
    const network = stringValue(row.network) ?? 'unknown'
    byNetwork.set(network, (byNetwork.get(network) ?? 0) + 1)
  })

  return lines([
    '<b>Wallets</b>',
    `<b>Total:</b>\n${total.count}${unavailableSuffix(total)}`,
    `<b>Active:</b>\n${active.count}${unavailableSuffix(active)}`,
    `<b>Used:</b>\n${fundedUsers} users with positive ledger balance`,
    `<b>Empty:</b>\n${emptyUsers} users with zero ledger balance`,
    `<b>By network:</b>\n${Array.from(byNetwork.entries()).map(([network, count]) => `${escapeHtml(network)}: ${count}`).join('\n') || 'No wallet rows found'}`,
  ])
}

async function ordersCommand(supabase: SupabaseClient) {
  const today = startOfUtcDay()
  const [pending, completed, todayOrders] = await Promise.all([
    countRows(supabase, 'orders', (query) => query.in('status', ['draft', 'awaiting_verification', 'usdt_received', 'inr_sent'])),
    countRows(supabase, 'orders', (query) => query.eq('status', 'completed')),
    countRows(supabase, 'orders', (query) => query.gte('created_at', today)),
  ])

  return lines([
    '<b>Orders</b>',
    `<b>Pending:</b>\n${pending.count}${unavailableSuffix(pending)}`,
    `<b>Completed:</b>\n${completed.count}${unavailableSuffix(completed)}`,
    `<b>Today:</b>\n${todayOrders.count}${unavailableSuffix(todayOrders)}`,
  ])
}

async function usersCommand(supabase: SupabaseClient) {
  const today = startOfUtcDay()
  const [total, verified, todaySignups] = await Promise.all([
    countRows(supabase, 'profiles'),
    countRows(supabase, 'profiles', (query) => query.eq('kyc_status', 'approved')),
    countRows(supabase, 'profiles', (query) => query.gte('created_at', today)),
  ])

  return lines([
    '<b>Users</b>',
    `<b>Total users:</b>\n${total.count}${unavailableSuffix(total)}`,
    `<b>Verified users:</b>\n${verified.count}${unavailableSuffix(verified)}`,
    `<b>Today's signups:</b>\n${todaySignups.count}${unavailableSuffix(todaySignups)}`,
  ])
}

async function depositsCommand(supabase: SupabaseClient) {
  const today = startOfUtcDay()
  const yesterday = new Date(Date.now() - DAY_MS)
  const yesterdayStart = startOfUtcDay(yesterday)
  const sevenDaysAgo = isoAgo(7 * DAY_MS)
  const { rows } = await fetchRows(
    supabase,
    'wallet_transactions',
    'amount, created_at',
    (query) => query.eq('transaction_type', 'deposit').gte('created_at', sevenDaysAgo).limit(10000),
  )

  const todayRows = rows.filter((row) => String(row.created_at) >= today)
  const yesterdayRows = rows.filter((row) => String(row.created_at) >= yesterdayStart && String(row.created_at) < today)
  const sum = (items: Row[]) => items.reduce((total, row) => total + numberValue(row.amount), 0)

  return lines([
    '<b>Deposits</b>',
    `<b>Today:</b>\n${todayRows.length} deposits, ${formatAmount(sum(todayRows), 'USDT')}`,
    `<b>Yesterday:</b>\n${yesterdayRows.length} deposits, ${formatAmount(sum(yesterdayRows), 'USDT')}`,
    `<b>Last 7 days:</b>\n${rows.length} deposits, ${formatAmount(sum(rows), 'USDT')}`,
  ])
}

async function withdrawalsCommand(supabase: SupabaseClient) {
  const [pending, completed, rejected] = await Promise.all([
    countRows(supabase, 'orders', (query) => query.in('status', ['draft', 'awaiting_verification', 'usdt_received', 'inr_sent'])),
    countRows(supabase, 'orders', (query) => query.eq('status', 'completed')),
    countRows(supabase, 'orders', (query) => query.in('status', ['rejected', 'refund_support', 'expired'])),
  ])

  return lines([
    '<b>Withdrawals</b>',
    `<b>Pending:</b>\n${pending.count}${unavailableSuffix(pending)}`,
    `<b>Completed:</b>\n${completed.count}${unavailableSuffix(completed)}`,
    `<b>Rejected:</b>\n${rejected.count}${unavailableSuffix(rejected)}`,
  ])
}

async function revenueCommand(supabase: SupabaseClient) {
  const today = startOfUtcDay()
  const month = new Date()
  const monthStart = new Date(Date.UTC(month.getUTCFullYear(), month.getUTCMonth(), 1)).toISOString()
  const { rows } = await fetchRows(
    supabase,
    'orders',
    'usdt_amount, inr_amount, completed_at',
    (query) => query.eq('status', 'completed').limit(10000),
  )

  const completedToday = rows.filter((row) => String(row.completed_at ?? '') >= today)
  const completedMonth = rows.filter((row) => String(row.completed_at ?? '') >= monthStart)
  const sumUsdt = (items: Row[]) => items.reduce((total, row) => total + numberValue(row.usdt_amount), 0)
  const sumInr = (items: Row[]) => items.reduce((total, row) => total + numberValue(row.inr_amount), 0)

  return lines([
    '<b>Revenue</b>',
    '<i>No fee/revenue column is configured in the current schema; showing completed order volume.</i>',
    `<b>Today:</b>\n${formatAmount(sumUsdt(completedToday), 'USDT')} / ${formatInr(sumInr(completedToday))}`,
    `<b>This month:</b>\n${formatAmount(sumUsdt(completedMonth), 'USDT')} / ${formatInr(sumInr(completedMonth))}`,
    `<b>Lifetime:</b>\n${formatAmount(sumUsdt(rows), 'USDT')} / ${formatInr(sumInr(rows))}`,
  ])
}

async function healthCommand(supabase: SupabaseClient) {
  const [health, db] = await Promise.all([fetchMonitorHealth(supabase), dbLatencyMs(supabase)])
  const chainLines =
    health?.chains.map((chain) => {
      return `${escapeHtml(chain.network)}: ${escapeHtml(chain.status)}, block ${chain.currentBlock ?? 'n/a'}, ${chain.rpcLatencyMs ?? 'n/a'} ms`
    }) ?? []

  return lines([
    '<b>System Health</b>',
    `<b>Worker:</b>\n${escapeHtml(health?.status ?? 'unknown')}`,
    `<b>DB latency:</b>\n${db.ok ? `${db.latencyMs} ms` : `offline (${escapeHtml(db.error)})`}`,
    `<b>Queue:</b>\n${health?.totals.processingQueue ?? 0} monitor / ${getTelegramNotificationQueueSize()} telegram`,
    `<b>WebSocket:</b>\n${chainLines.join('\n') || 'not reported'}`,
    `<b>Fallback mode:</b>\n${health?.chains.some((chain) => chain.fallbackActive) ? 'active' : 'inactive'}`,
    `<b>Memory:</b>\n${health?.runtime.memoryRssMb ?? 'n/a'} MB RSS`,
    `<b>CPU:</b>\n${health?.runtime.cpuUserMs ?? 'n/a'} ms user / ${health?.runtime.cpuSystemMs ?? 'n/a'} ms system`,
    `<b>Dead letters:</b>\n${health?.totals.deadLetterQueueSize ?? 0}`,
  ])
}

function versionCommand() {
  const commit =
    process.env.VERCEL_GIT_COMMIT_SHA ||
    process.env.NEXT_PUBLIC_VERCEL_GIT_COMMIT_SHA ||
    process.env.GIT_COMMIT ||
    'unknown'
  return lines([
    '<b>Version</b>',
    `<b>Git commit:</b>\n${escapeHtml(commit)}`,
    `<b>Build time:</b>\n${escapeHtml(process.env.BUILD_TIME || process.env.NEXT_PUBLIC_BUILD_TIME || 'unknown')}`,
    `<b>Deployment:</b>\n${escapeHtml(process.env.VERCEL_ENV || process.env.NODE_ENV || 'unknown')}`,
  ])
}

async function statsCommand(supabase: SupabaseClient) {
  const today = startOfUtcDay()
  const [users, orders, deposits, withdrawals, wallets, revenue] = await Promise.all([
    countRows(supabase, 'profiles'),
    countRows(supabase, 'orders', (query) => query.gte('created_at', today)),
    fetchRows(supabase, 'wallet_transactions', 'amount', (query) =>
      query.eq('transaction_type', 'deposit').gte('created_at', today).limit(10000),
    ),
    countRows(supabase, 'orders', (query) => query.eq('status', 'completed').gte('completed_at', today)),
    countRows(supabase, 'user_deposit_addresses'),
    fetchRows(supabase, 'orders', 'usdt_amount, inr_amount', (query) =>
      query.eq('status', 'completed').gte('completed_at', today).limit(10000),
    ),
  ])

  const depositVolume = deposits.rows.reduce((sum, row) => sum + numberValue(row.amount), 0)
  const orderVolume = revenue.rows.reduce((sum, row) => sum + numberValue(row.usdt_amount), 0)

  return lines([
    '<b>AMOTCX Dashboard</b>',
    `<b>Users:</b>\n${users.count}`,
    `<b>Orders today:</b>\n${orders.count}`,
    `<b>Volume today:</b>\n${formatAmount(orderVolume, 'USDT')}`,
    `<b>Deposits today:</b>\n${deposits.rows.length} / ${formatAmount(depositVolume, 'USDT')}`,
    `<b>Withdrawals completed today:</b>\n${withdrawals.count}`,
    `<b>Revenue:</b>\nSchema has no fee column; volume shown in /revenue`,
    `<b>Wallets:</b>\n${wallets.count}`,
  ])
}
