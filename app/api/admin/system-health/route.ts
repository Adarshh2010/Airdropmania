import { NextResponse } from 'next/server'
import { requireAdmin } from '@/lib/auth/admin'
import { jsonError } from '@/lib/security/api'
import { HEALTH_SETTINGS_KEY, type DepositMonitorHealthSnapshot } from '@/lib/wallet/deposit-event-monitor'

type HealthStatus = 'healthy' | 'slow' | 'offline' | 'warning' | 'unknown'

type RpcCheck = {
  name: string
  status: HealthStatus
  blockHeight: number | null
  latencyMs: number | null
  error?: string
}

type Row = Record<string, unknown>

const CACHE_MS = 15_000
const SLOW_DB_MS = 750
const SLOW_RPC_MS = 2500
const STALE_MONITOR_MS = 2 * 60 * 1000
const DAY_MS = 24 * 60 * 60 * 1000

let cached:
  | {
      expiresAt: number
      data: unknown
    }
  | null = null

function nowIso() {
  return new Date().toISOString()
}

function isoAgo(ms: number) {
  return new Date(Date.now() - ms).toISOString()
}

function elapsedMs(startedAt: number) {
  return Math.max(0, Math.round(performance.now() - startedAt))
}

function cleanError(error: unknown) {
  const message = error instanceof Error ? error.message : String(error || '')
  return message.slice(0, 140)
}

function getString(row: Row | undefined, key: string) {
  const value = row?.[key]
  return typeof value === 'string' ? value : null
}

function getNumber(row: Row, key: string) {
  const value = row[key]
  return typeof value === 'number' && Number.isFinite(value) ? value : undefined
}

function isDepositMonitorHealth(value: unknown): value is DepositMonitorHealthSnapshot {
  if (!value || typeof value !== 'object') return false
  const candidate = value as Partial<DepositMonitorHealthSnapshot>
  return candidate.version === 1 && candidate.mode === 'event-driven' && Array.isArray(candidate.chains)
}

async function timed<T>(fn: () => Promise<T>) {
  const startedAt = performance.now()
  const value = await fn()
  return { value, latencyMs: elapsedMs(startedAt) }
}

async function countRows(
  supabase: Awaited<ReturnType<typeof requireAdmin>>['supabase'],
  table: string,
  apply?: (query: any) => any,
) {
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

async function latestRows(
  supabase: Awaited<ReturnType<typeof requireAdmin>>['supabase'],
  table: string,
  columns: string,
  orderColumn: string,
  limit: number,
  apply?: (query: any) => any,
) {
  try {
    let query = supabase
      .from(table)
      .select(columns)
      .order(orderColumn, { ascending: false })
      .limit(limit)
    if (apply) query = apply(query)
    const { data, error } = await query
    if (error) throw error
    return { data: (Array.isArray(data) ? data : []) as unknown as Row[], available: true }
  } catch (error) {
    return { data: [] as Row[], available: false, error: cleanError(error) }
  }
}

async function checkEvmRpc(name: string, url: string | undefined): Promise<RpcCheck> {
  if (!url) {
    return { name, status: 'unknown', blockHeight: null, latencyMs: null, error: 'RPC URL not configured' }
  }

  try {
    const { value, latencyMs } = await timed(async () => {
      const response = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'eth_blockNumber', params: [] }),
        cache: 'no-store',
      })
      if (!response.ok) throw new Error(`HTTP ${response.status}`)
      const data = (await response.json()) as { result?: string; error?: { message?: string } }
      if (data.error) throw new Error(data.error.message ?? 'RPC error')
      return Number.parseInt(data.result ?? '0x0', 16)
    })

    return {
      name,
      status: latencyMs > SLOW_RPC_MS ? 'slow' : 'healthy',
      blockHeight: Number.isFinite(value) ? value : null,
      latencyMs,
    }
  } catch (error) {
    return { name, status: 'offline', blockHeight: null, latencyMs: null, error: cleanError(error) }
  }
}

async function checkTronRpc(): Promise<RpcCheck> {
  const apiKey = process.env.TRONGRID_API_KEY
  try {
    const { value, latencyMs } = await timed(async () => {
      const response = await fetch('https://api.trongrid.io/wallet/getnowblock', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(apiKey ? { 'TRON-PRO-API-KEY': apiKey } : {}),
        },
        body: '{}',
        cache: 'no-store',
      })
      if (!response.ok) throw new Error(`HTTP ${response.status}`)
      const data = (await response.json()) as { block_header?: { raw_data?: { number?: number } } }
      return data.block_header?.raw_data?.number ?? null
    })

    return {
      name: 'TRON',
      status: latencyMs > SLOW_RPC_MS ? 'slow' : 'healthy',
      blockHeight: value,
      latencyMs,
    }
  } catch (error) {
    return { name: 'TRON', status: 'offline', blockHeight: null, latencyMs: null, error: cleanError(error) }
  }
}

function averageProcessingMs(rows: Array<Record<string, unknown>>, startKey: string, endKey: string) {
  const durations = rows
    .map((row) => {
      const started = new Date(String(row[startKey] ?? '')).getTime()
      const ended = new Date(String(row[endKey] ?? '')).getTime()
      return Number.isFinite(started) && Number.isFinite(ended) && ended >= started
        ? ended - started
        : null
    })
    .filter((value): value is number => typeof value === 'number')

  if (!durations.length) return null
  return Math.round(durations.reduce((sum, value) => sum + value, 0) / durations.length)
}

export async function GET() {
  const { supabase, isAdmin } = await requireAdmin()

  if (!isAdmin) {
    return jsonError('Admin access required.', 403)
  }

  const now = Date.now()
  if (cached && cached.expiresAt > now) {
    return NextResponse.json(cached.data, {
      headers: { 'Cache-Control': 'private, max-age=10' },
    })
  }

  const checkedAt = nowIso()
  const todayIso = new Date().toISOString().slice(0, 10)
  const todayStart = `${todayIso}T00:00:00.000Z`

  const dbStartedAt = performance.now()
  const { error: dbError } = await supabase.from('profiles').select('id', { count: 'exact', head: true }).limit(1)
  const dbLatencyMs = elapsedMs(dbStartedAt)

  const [
    rpcChecks,
    totalUsers,
    pendingOrders,
    completedOrders,
    todayCompletedOrders,
    pendingDeposits,
    todayDeposits,
    pendingSweeps,
    failedSweepsToday,
    latestDeposits,
    latestWalletTx,
    latestOrders,
    latestSweeps,
    latestAdminActions,
    latestSwpLogs,
    failedSwpToday,
  ] = await Promise.all([
    Promise.all([
      checkTronRpc(),
      checkEvmRpc('BSC', process.env.QUICKNODE_BSC_URL || process.env.BSC_RPC_URL),
      checkEvmRpc('Ethereum', process.env.QUICKNODE_ETH_URL || process.env.ETH_RPC_URL),
      checkEvmRpc('Base', process.env.BASE_RPC_URL || 'https://mainnet.base.org'),
    ]),
    countRows(supabase, 'profiles'),
    countRows(supabase, 'orders', (query) => query.in('status', ['awaiting_verification', 'usdt_received', 'inr_sent', 'draft'])),
    countRows(supabase, 'orders', (query) => query.eq('status', 'completed')),
    countRows(supabase, 'orders', (query) => query.eq('status', 'completed').gte('completed_at', todayStart)),
    countRows(supabase, 'deposit_requests', (query) => query.eq('status', 'pending')),
    countRows(supabase, 'wallet_transactions', (query) => query.eq('transaction_type', 'deposit').gte('created_at', todayStart)),
    countRows(supabase, 'treasury_sweeps', (query) => query.eq('status', 'pending')),
    countRows(supabase, 'treasury_sweeps', (query) => query.eq('status', 'failed').gte('created_at', todayStart)),
    latestRows(supabase, 'detected_deposits', 'id, network, asset, amount, status, detected_at, credited_at, tx_hash', 'detected_at', 50),
    latestRows(supabase, 'wallet_transactions', 'id, user_id, network, transaction_type, amount, balance_after, tx_hash, created_at, metadata', 'created_at', 50),
    latestRows(supabase, 'orders', 'id, user_id, network, usdt_amount, inr_amount, payment_mode, status, created_at, updated_at, completed_at', 'created_at', 50),
    latestRows(supabase, 'treasury_sweeps', 'id, user_id, network, token, amount, status, tx_hash, error_message, created_at, updated_at', 'created_at', 50),
    latestRows(supabase, 'admin_action_logs', 'id, actor_id, action, target_table, target_id, created_at', 'created_at', 50),
    latestRows(supabase, 'swp_execution_logs', 'id, user_id, plan_id, status, error_message, executed_at, created_at', 'created_at', 20),
    countRows(supabase, 'swp_execution_logs', (query) => query.eq('status', 'failed').gte('created_at', todayStart)),
  ])

  const latestDepositCredit = latestWalletTx.data.find((row) => getString(row, 'transaction_type') === 'deposit')
  const latestSweep = latestSweeps.data[0]
  const latestScannerRow = latestDeposits.data[0]
  const pendingWithdrawalCount = pendingOrders.count
  const failedJobsToday = failedSweepsToday.count + failedSwpToday.count

  const { data: monitorHealthRow } = await supabase
    .from('platform_settings')
    .select('value, updated_at')
    .eq('key', HEALTH_SETTINGS_KEY)
    .maybeSingle()
  const depositEventMonitor = isDepositMonitorHealth(monitorHealthRow?.value)
    ? monitorHealthRow.value
    : null
  const depositMonitorUpdatedAtMs = depositEventMonitor?.updatedAt
    ? new Date(depositEventMonitor.updatedAt).getTime()
    : null
  const depositMonitorIsStale =
    typeof depositMonitorUpdatedAtMs === 'number' &&
    Number.isFinite(depositMonitorUpdatedAtMs) &&
    Date.now() - depositMonitorUpdatedAtMs > STALE_MONITOR_MS

  const avgDepositMs = averageProcessingMs(latestDeposits.data as Array<Record<string, unknown>>, 'detected_at', 'credited_at')
  const avgWithdrawalMs = averageProcessingMs(
    (latestOrders.data as Array<Record<string, unknown>>).filter((row) => row.status === 'completed'),
    'created_at',
    'completed_at',
  )

  const alerts = [
    ...rpcChecks
      .filter((rpc) => rpc.status === 'offline' || rpc.status === 'slow')
      .map((rpc) => ({
        severity: rpc.status === 'offline' ? 'critical' : 'warning',
        title: `${rpc.name} RPC ${rpc.status}`,
        detail: rpc.error ?? `Latency ${rpc.latencyMs} ms`,
      })),
    ...(dbError
      ? [{ severity: 'critical', title: 'Database offline', detail: cleanError(dbError) }]
      : dbLatencyMs > SLOW_DB_MS
        ? [{ severity: 'warning', title: 'Database slow', detail: `${dbLatencyMs} ms response time` }]
        : []),
    ...(pendingDeposits.count > 20
      ? [{ severity: 'warning', title: 'Pending deposits elevated', detail: `${pendingDeposits.count} deposits pending` }]
      : []),
    ...(pendingSweeps.count > 10
      ? [{ severity: 'warning', title: 'Sweep backlog elevated', detail: `${pendingSweeps.count} sweeps pending` }]
      : []),
    ...(failedJobsToday > 0
      ? [{ severity: 'warning', title: 'Failed jobs today', detail: `${failedJobsToday} failure records detected` }]
      : []),
    ...(getString(latestScannerRow, 'detected_at') && Date.now() - new Date(getString(latestScannerRow, 'detected_at') ?? '').getTime() > 30 * 60 * 1000
      ? [{ severity: 'warning', title: 'No recent scanner activity', detail: 'No detected deposit activity in the last 30 minutes' }]
      : []),
    ...(!depositEventMonitor
      ? [{
          severity: 'critical',
          title: 'Deposit event monitor heartbeat missing',
          detail: 'The independent deposit worker has not published health yet.',
          action: 'Start or restart the production deposit worker. Until it is online, keep the cron polling scanner enabled.',
        }]
      : []),
    ...(depositMonitorIsStale
      ? [{
          severity: 'critical',
          title: 'Deposit event monitor heartbeat stale',
          detail: `Last worker health update was ${depositEventMonitor?.updatedAt ?? 'unknown'}.`,
          action: 'Check the worker process immediately. Keep polling fallback enabled until health updates resume.',
        }]
      : []),
    ...(depositEventMonitor?.chains.some((chain) => chain.status === 'error')
      ? [{
          severity: 'critical',
          title: 'Deposit event monitor error',
          detail: 'One or more WebSocket listeners reported errors.',
          action: 'Fallback scanner is expected to stay active. Check WebSocket provider URLs, RPC health, and worker logs.',
        }]
      : []),
    ...(depositEventMonitor?.chains.some((chain) => chain.status === 'reconnecting' || chain.status === 'fallback')
      ? [{
          severity: 'warning',
          title: 'Deposit monitor using fallback',
          detail: 'At least one chain is reconnecting or scanning as backup.',
          action: 'Deposits are still monitored by polling fallback. Check the affected chain WebSocket endpoint and reconnect count.',
        }]
      : []),
    ...((depositEventMonitor?.totals.deadLetterQueueSize ?? 0) > 0
      ? [{
          severity: 'critical',
          title: 'Deposit dead letter queue is not empty',
          detail: `${depositEventMonitor?.totals.deadLetterQueueSize} deposit events need admin review.`,
          action: 'Review failed deposit events before clearing. Do not manually credit unless the verified ledger path confirms ownership and idempotency.',
        }]
      : []),
    ...((depositEventMonitor?.totals.processingQueue ?? 0) > 100
      ? [{
          severity: 'warning',
          title: 'Deposit queue growing',
          detail: `${depositEventMonitor?.totals.processingQueue} events are pending or processing.`,
          action: 'Check RPC latency and worker logs. Do not stop the worker unless another instance is already running.',
        }]
      : []),
    ...((depositEventMonitor?.totals.failedDeposits ?? 0) > 0
      ? [{
          severity: 'warning',
          title: 'Deposit monitor failures',
          detail: `${depositEventMonitor?.totals.failedDeposits} events failed after retry.`,
          action: 'Inspect failed verification reasons and provider health. Keep fallback enabled while investigating.',
        }]
      : []),
    ...(depositEventMonitor?.chains.some((chain) => {
      if (!chain.lastHeartbeatAt) return false
      return Date.now() - new Date(chain.lastHeartbeatAt).getTime() > 2 * 60 * 1000
    })
      ? [{
          severity: 'warning',
          title: 'Deposit chain heartbeat stale',
          detail: 'At least one chain has not reported a recent block or heartbeat.',
          action: 'Confirm fallback is active for that chain and verify the provider endpoint is accepting websocket subscriptions.',
        }]
      : []),
  ]

  const recentActivity = [
    ...latestWalletTx.data.map((row) => ({
      id: `wallet-${String(row.id)}`,
      type: getString(row, 'transaction_type') === 'deposit' ? 'Deposit credited' : 'Wallet ledger',
      status: 'ok',
      amount: getNumber(row, 'amount'),
      network: getString(row, 'network'),
      txHash: getString(row, 'tx_hash'),
      at: getString(row, 'created_at'),
    })),
    ...latestOrders.data.map((row) => ({
      id: `order-${String(row.id)}`,
      type: getString(row, 'status') === 'completed' ? 'Order completed' : 'Order activity',
      status: getString(row, 'status') ?? 'unknown',
      amount: getNumber(row, 'usdt_amount'),
      network: getString(row, 'network'),
      at: getString(row, 'completed_at') ?? getString(row, 'updated_at') ?? getString(row, 'created_at'),
    })),
    ...latestSweeps.data.map((row) => ({
      id: `sweep-${String(row.id)}`,
      type: getString(row, 'status') === 'completed' ? 'Sweep finished' : 'Sweep activity',
      status: getString(row, 'status') ?? 'unknown',
      amount: getNumber(row, 'amount'),
      network: getString(row, 'network'),
      txHash: getString(row, 'tx_hash'),
      at: getString(row, 'updated_at') ?? getString(row, 'created_at'),
    })),
    ...latestAdminActions.data.map((row) => ({
      id: `admin-${String(row.id)}`,
      type: getString(row, 'action') ?? 'Admin action',
      status: getString(row, 'target_table') ?? 'admin',
      at: getString(row, 'created_at'),
    })),
  ]
    .filter((row) => typeof row.at === 'string')
    .sort((a, b) => new Date(String(b.at)).getTime() - new Date(String(a.at)).getTime())
    .slice(0, 50)

  const data = {
    checkedAt,
    services: {
      database: {
        status: dbError ? 'offline' : dbLatencyMs > SLOW_DB_MS ? 'slow' : 'healthy',
        latencyMs: dbError ? null : dbLatencyMs,
        lastChecked: checkedAt,
      },
      apiServer: {
        status: 'healthy',
        latencyMs: null,
        lastChecked: checkedAt,
      },
      blockchainRpc: rpcChecks,
      depositScanner: {
        status: 'unknown',
        lastScan: getString(latestScannerRow, 'detected_at'),
        currentQueue: pendingDeposits.count,
        pendingDeposits: pendingDeposits.count,
        lastSuccessfulCredit: getString(latestDepositCredit, 'created_at'),
      },
      depositEventMonitor,
      sweepService: {
        status: 'unknown',
        pendingSweeps: pendingSweeps.count,
        lastSweepTime: getString(latestSweep, 'updated_at') ?? getString(latestSweep, 'created_at'),
      },
      queue: {
        available: false,
        jobsWaiting: null,
        jobsCompleted: null,
        jobsFailed: null,
        retryCount: null,
      },
      backgroundJobs: {
        lastSuccessfulExecution: getString(latestSwpLogs.data.find((row) => getString(row, 'status') === 'success'), 'created_at'),
        nextExecution: null,
        currentStatus: 'unknown',
      },
    },
    stats: {
      todayDeposits: todayDeposits.count,
      todayWithdrawals: todayCompletedOrders.count,
      pendingDeposits: pendingDeposits.count,
      pendingWithdrawals: pendingWithdrawalCount,
      pendingSweeps: pendingSweeps.count,
      pendingOrders: pendingOrders.count,
      completedOrders: completedOrders.count,
      totalUsers: totalUsers.count,
      onlineAdmins: null,
      failedJobsToday,
      averageDepositProcessingMs: avgDepositMs,
      averageWithdrawalProcessingMs: avgWithdrawalMs,
    },
    alerts,
    recentActivity,
    unavailable: {
      detectedDeposits: !latestDeposits.available ? latestDeposits.error : null,
      treasurySweeps: !latestSweeps.available ? latestSweeps.error : null,
      adminActions: !latestAdminActions.available ? latestAdminActions.error : null,
      swpLogs: !latestSwpLogs.available ? latestSwpLogs.error : null,
    },
  }

  cached = {
    data,
    expiresAt: Date.now() + CACHE_MS,
  }

  return NextResponse.json(data, {
    headers: { 'Cache-Control': 'private, max-age=10' },
  })
}
