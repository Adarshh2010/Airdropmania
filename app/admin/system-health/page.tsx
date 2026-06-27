'use client'

import { useEffect, useMemo, useState } from 'react'
import {
  Activity,
  AlertTriangle,
  Clock,
  Database,
  type LucideIcon,
  RadioTower,
  RefreshCw,
  Server,
  ShieldCheck,
  Timer,
  Users,
  Workflow,
} from 'lucide-react'
import { PageHeader } from '@/components/admin/page-header'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'

type Status =
  | 'healthy'
  | 'slow'
  | 'offline'
  | 'warning'
  | 'unknown'
  | 'running'
  | 'idle'
  | 'starting'
  | 'connected'
  | 'reconnecting'
  | 'fallback'
  | 'stopped'
  | 'error'

type RpcCheck = {
  name: string
  status: Status
  blockHeight: number | null
  latencyMs: number | null
  error?: string
}

type ActivityRow = {
  id: string
  type: string
  status: string
  amount?: number
  network?: string
  txHash?: string
  at: string
}

type DepositMonitorChain = {
  network: string
  transport: string
  status: Status
  currentBlock: number | null
  lastHeartbeatAt: string | null
  lastEventAt: string | null
  lastDepositAt: string | null
  lastProcessedTx: string | null
  rpcLatencyMs: number | null
  reconnectCount: number
  failedReconnects: number
  eventsReceived: number
  duplicatesIgnored: number
  depositsCredited: number
  pendingConfirmations: number
  processingQueue: number
  deadLetterQueueSize: number
  retryCount: number
  failedDeposits: number
  verificationFailures: number
  averageProcessingLatencyMs: number | null
  fallbackActive: boolean
  lastError: string | null
}

type DepositMonitorHealth = {
  mode: 'event-driven'
  status: Status
  startedAt: string
  updatedAt: string
  processId: number | null
  chains: DepositMonitorChain[]
  totals: {
    eventsReceived: number
    depositsCredited: number
    duplicatesIgnored: number
    pendingConfirmations: number
    processingQueue: number
    deadLetterQueueSize: number
    reconnectCount: number
    failedReconnects: number
    retryCount: number
    failedDeposits: number
    verificationFailures: number
  }
  runtime: {
    memoryRssMb: number | null
    memoryHeapUsedMb: number | null
    uptimeSec: number | null
    cpuUserMs: number | null
    cpuSystemMs: number | null
  }
}

type HealthPayload = {
  checkedAt: string
  services: {
    database: { status: Status; latencyMs: number | null; lastChecked: string }
    apiServer: { status: Status; latencyMs: number | null; lastChecked: string }
    blockchainRpc: RpcCheck[]
    depositScanner: {
      status: Status
      lastScan: string | null
      currentQueue: number
      pendingDeposits: number
      lastSuccessfulCredit: string | null
    }
    depositEventMonitor: DepositMonitorHealth | null
    sweepService: {
      status: Status
      pendingSweeps: number
      lastSweepTime: string | null
    }
    queue: {
      available: boolean
      jobsWaiting: number | null
      jobsCompleted: number | null
      jobsFailed: number | null
      retryCount: number | null
    }
    backgroundJobs: {
      lastSuccessfulExecution: string | null
      nextExecution: string | null
      currentStatus: Status
    }
  }
  stats: {
    todayDeposits: number
    todayWithdrawals: number
    pendingDeposits: number
    pendingWithdrawals: number
    pendingSweeps: number
    pendingOrders: number
    completedOrders: number
    totalUsers: number
    onlineAdmins: number | null
    failedJobsToday: number
    averageDepositProcessingMs: number | null
    averageWithdrawalProcessingMs: number | null
  }
  alerts: Array<{ severity: string; title: string; detail: string; action?: string }>
  recentActivity: ActivityRow[]
}

const statusStyles: Record<string, string> = {
  healthy: 'bg-emerald-50 text-emerald-700 ring-emerald-100 dark:bg-emerald-400/10 dark:text-emerald-200 dark:ring-emerald-400/20',
  running: 'bg-emerald-50 text-emerald-700 ring-emerald-100 dark:bg-emerald-400/10 dark:text-emerald-200 dark:ring-emerald-400/20',
  connected: 'bg-emerald-50 text-emerald-700 ring-emerald-100 dark:bg-emerald-400/10 dark:text-emerald-200 dark:ring-emerald-400/20',
  idle: 'bg-slate-50 text-slate-700 ring-slate-200 dark:bg-white/8 dark:text-slate-200 dark:ring-white/10',
  starting: 'bg-slate-50 text-slate-700 ring-slate-200 dark:bg-white/8 dark:text-slate-200 dark:ring-white/10',
  stopped: 'bg-slate-50 text-slate-700 ring-slate-200 dark:bg-white/8 dark:text-slate-200 dark:ring-white/10',
  slow: 'bg-amber-50 text-amber-700 ring-amber-100 dark:bg-amber-400/10 dark:text-amber-100 dark:ring-amber-400/20',
  warning: 'bg-amber-50 text-amber-700 ring-amber-100 dark:bg-amber-400/10 dark:text-amber-100 dark:ring-amber-400/20',
  reconnecting: 'bg-amber-50 text-amber-700 ring-amber-100 dark:bg-amber-400/10 dark:text-amber-100 dark:ring-amber-400/20',
  fallback: 'bg-amber-50 text-amber-700 ring-amber-100 dark:bg-amber-400/10 dark:text-amber-100 dark:ring-amber-400/20',
  offline: 'bg-rose-50 text-rose-700 ring-rose-100 dark:bg-rose-400/10 dark:text-rose-100 dark:ring-rose-400/20',
  error: 'bg-rose-50 text-rose-700 ring-rose-100 dark:bg-rose-400/10 dark:text-rose-100 dark:ring-rose-400/20',
  unknown: 'bg-slate-50 text-slate-600 ring-slate-200 dark:bg-white/8 dark:text-slate-300 dark:ring-white/10',
}

function formatDate(value: string | null | undefined) {
  if (!value) return '—'
  return new Date(value).toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  })
}

function formatDuration(ms: number | null) {
  if (ms === null || !Number.isFinite(ms)) return '—'
  if (ms < 1000) return `${ms} ms`
  return `${(ms / 1000).toFixed(1)} s`
}

function formatNumber(value: number | null | undefined) {
  if (value === null || value === undefined) return '—'
  return value.toLocaleString('en-IN')
}

function StatusPill({ status }: { status: Status | string }) {
  return (
    <span className={cn('inline-flex rounded-full px-2.5 py-1 text-[11px] font-bold capitalize ring-1', statusStyles[status] ?? statusStyles.unknown)}>
      {status}
    </span>
  )
}

function SkeletonBlock({ className }: { className?: string }) {
  return <div className={cn('animate-pulse rounded-2xl bg-sidebar-accent/70 dark:bg-white/[0.06]', className)} />
}

function HealthCard({
  title,
  status,
  icon: Icon,
  primary,
  secondary,
}: {
  title: string
  status: Status | string
  icon: LucideIcon
  primary: string
  secondary?: string
}) {
  return (
    <div className="rounded-2xl border border-sidebar-border/80 bg-white p-4 shadow-sm dark:border-white/10 dark:bg-white/[0.035]">
      <div className="flex items-start justify-between gap-3">
        <div className="flex min-w-0 items-center gap-3">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-sidebar-primary/10 text-sidebar-primary dark:bg-emerald-400/10 dark:text-emerald-200">
            <Icon className="h-5 w-5" />
          </span>
          <div className="min-w-0">
            <p className="font-semibold text-sidebar-foreground">{title}</p>
            <p className="mt-1 text-sm text-sidebar-foreground/55">{primary}</p>
            {secondary && <p className="mt-0.5 text-xs text-sidebar-foreground/42">{secondary}</p>}
          </div>
        </div>
        <StatusPill status={status} />
      </div>
    </div>
  )
}

function StatTile({ label, value, hint }: { label: string; value: string; hint?: string }) {
  return (
    <div className="rounded-2xl border border-sidebar-border/80 bg-white p-4 shadow-sm dark:border-white/10 dark:bg-white/[0.035]">
      <p className="text-[11px] font-bold uppercase tracking-[0.13em] text-sidebar-foreground/45">{label}</p>
      <p className="mt-2 text-2xl font-semibold tracking-tight text-sidebar-foreground">{value}</p>
      {hint && <p className="mt-1 text-xs text-sidebar-foreground/50">{hint}</p>}
    </div>
  )
}

async function fetchHealth() {
  const response = await fetch('/api/admin/system-health', {
    credentials: 'include',
    cache: 'no-store',
  })
  const data = (await response.json().catch(() => null)) as HealthPayload & { error?: string } | null
  if (!response.ok || !data) throw new Error(data?.error ?? 'Could not load system health.')
  return data
}

export default function AdminSystemHealthPage() {
  const [data, setData] = useState<HealthPayload | null>(null)
  const [loading, setLoading] = useState(true)
  const [refreshing, setRefreshing] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function load(showSpinner = false) {
    if (showSpinner) setRefreshing(true)
    setError(null)
    try {
      setData(await fetchHealth())
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not load system health.')
    } finally {
      setLoading(false)
      setRefreshing(false)
    }
  }

  useEffect(() => {
    void load()
    const timer = window.setInterval(() => void load(), 45_000)
    return () => window.clearInterval(timer)
  }, [])

  const statTiles = useMemo(() => {
    if (!data) return []
    return [
      ['Today deposits', formatNumber(data.stats.todayDeposits)],
      ['Today withdrawals', formatNumber(data.stats.todayWithdrawals)],
      ['Pending deposits', formatNumber(data.stats.pendingDeposits)],
      ['Pending withdrawals', formatNumber(data.stats.pendingWithdrawals)],
      ['Pending sweeps', formatNumber(data.stats.pendingSweeps)],
      ['Pending orders', formatNumber(data.stats.pendingOrders)],
      ['Completed orders', formatNumber(data.stats.completedOrders)],
      ['Total users', formatNumber(data.stats.totalUsers)],
      ['Online admins', formatNumber(data.stats.onlineAdmins)],
      ['Failed jobs today', formatNumber(data.stats.failedJobsToday)],
      ['Avg recent deposit time', formatDuration(data.stats.averageDepositProcessingMs)],
      ['Avg recent withdrawal time', formatDuration(data.stats.averageWithdrawalProcessingMs)],
    ] satisfies Array<[string, string]>
  }, [data])

  const depositMonitorActionChains = useMemo(() => {
    if (!data?.services.depositEventMonitor) return []
    return data.services.depositEventMonitor.chains.filter((chain) => (
      chain.status === 'error' ||
      chain.status === 'reconnecting' ||
      chain.status === 'fallback' ||
      chain.fallbackActive
    ))
  }, [data])

  return (
    <>
      <PageHeader
        title="System Health"
        description="Read-only operations dashboard showing measured database, RPC, deposit, sweep, order, and settlement state."
        action={
          <Button
            type="button"
            onClick={() => void load(true)}
            disabled={refreshing}
            className="rounded-xl bg-sidebar-primary hover:bg-sidebar-primary/90"
          >
            <RefreshCw className={cn('mr-2 h-4 w-4', refreshing && 'animate-spin')} />
            Refresh
          </Button>
        }
      />

      {error && (
        <div className="mb-5 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-medium text-rose-800 dark:border-rose-400/20 dark:bg-rose-400/10 dark:text-rose-100">
          {error}
        </div>
      )}

      {loading && !data ? (
        <div className="grid gap-4">
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
            {Array.from({ length: 4 }).map((_, index) => (
              <SkeletonBlock key={index} className="h-28" />
            ))}
          </div>
          <SkeletonBlock className="h-72" />
        </div>
      ) : data ? (
        <div className="space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-sidebar-border/80 bg-white px-4 py-3 text-sm text-sidebar-foreground/60 shadow-sm dark:border-white/10 dark:bg-white/[0.035]">
            <span>Last checked {formatDate(data.checkedAt)}</span>
            <span className="inline-flex items-center gap-2">
              <span className="h-2 w-2 rounded-full bg-emerald-500" />
              Auto-refresh every 45 seconds
            </span>
          </div>

          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
            <HealthCard
              title="Database"
              status={data.services.database.status}
              icon={Database}
              primary={`Response ${formatDuration(data.services.database.latencyMs)}`}
              secondary={`Checked ${formatDate(data.services.database.lastChecked)}`}
            />
            <HealthCard
              title="API Server"
              status={data.services.apiServer.status}
              icon={Server}
              primary="Health endpoint returned this snapshot"
              secondary={`Checked ${formatDate(data.services.apiServer.lastChecked)}`}
            />
            <HealthCard
              title="Deposit Scanner"
              status={data.services.depositScanner.status}
              icon={RadioTower}
              primary={`${data.services.depositScanner.pendingDeposits} pending deposits`}
              secondary={`Last detected deposit ${formatDate(data.services.depositScanner.lastScan)}`}
            />
            <HealthCard
              title="Sweep Service"
              status={data.services.sweepService.status}
              icon={Workflow}
              primary={`${data.services.sweepService.pendingSweeps} pending sweeps`}
              secondary={`Last sweep record ${formatDate(data.services.sweepService.lastSweepTime)}`}
            />
          </div>

          <section className="rounded-2xl border border-sidebar-border/80 bg-white p-5 shadow-sm dark:border-white/10 dark:bg-white/[0.035]">
            <div className="mb-4 flex items-center justify-between gap-3">
              <div>
                <p className="font-semibold text-sidebar-foreground">Blockchain RPC</p>
                <p className="mt-1 text-sm text-sidebar-foreground/55">Read-only latency and block height checks.</p>
              </div>
              <ShieldCheck className="h-5 w-5 text-sidebar-primary" />
            </div>
            <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
              {data.services.blockchainRpc.map((rpc) => (
                <div key={rpc.name} className="rounded-2xl border border-sidebar-border/70 bg-sidebar-accent/35 p-4 dark:border-white/10 dark:bg-black/15">
                  <div className="flex items-center justify-between gap-3">
                    <p className="font-semibold text-sidebar-foreground">{rpc.name}</p>
                    <StatusPill status={rpc.status} />
                  </div>
                  <p className="mt-3 text-sm text-sidebar-foreground/55">Block {rpc.blockHeight ? formatNumber(rpc.blockHeight) : '—'}</p>
                  <p className="mt-1 text-xs text-sidebar-foreground/45">Latency {formatDuration(rpc.latencyMs)}</p>
                  {rpc.error && <p className="mt-2 text-xs text-amber-700 dark:text-amber-200">{rpc.error}</p>}
                </div>
              ))}
            </div>
          </section>

          <section className="rounded-2xl border border-sidebar-border/80 bg-white p-5 shadow-sm dark:border-white/10 dark:bg-white/[0.035]">
            <div className="mb-4 flex items-start justify-between gap-3">
              <div>
                <p className="font-semibold text-sidebar-foreground">Deposit Event Monitor</p>
                <p className="mt-1 text-sm text-sidebar-foreground/55">
                  WebSocket-driven deposit detection with scanner fallback.
                </p>
              </div>
              {data.services.depositEventMonitor ? (
                <StatusPill status={data.services.depositEventMonitor.status} />
              ) : (
                <StatusPill status="unknown" />
              )}
            </div>

            {data.services.depositEventMonitor ? (
              <div className="space-y-4">
                {depositMonitorActionChains.length > 0 && (
                  <div className="rounded-2xl border border-amber-200/80 bg-amber-50/80 p-4 text-sm text-amber-900 dark:border-amber-400/20 dark:bg-amber-400/10 dark:text-amber-100">
                    <p className="font-semibold">WebSocket degraded. Polling fallback is active.</p>
                    <p className="mt-1 text-xs text-amber-800/75 dark:text-amber-100/70">
                      Deposit crediting should continue through the backup scanner. Check WebSocket provider URLs, RPC health, and worker logs for {depositMonitorActionChains.map((chain) => chain.network).join(', ')}.
                    </p>
                  </div>
                )}
                <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
                  <StatTile label="Events received" value={formatNumber(data.services.depositEventMonitor.totals.eventsReceived)} />
                  <StatTile label="Deposits credited" value={formatNumber(data.services.depositEventMonitor.totals.depositsCredited)} />
                  <StatTile label="Pending confirmations" value={formatNumber(data.services.depositEventMonitor.totals.pendingConfirmations)} />
                  <StatTile label="Processing queue" value={formatNumber(data.services.depositEventMonitor.totals.processingQueue)} />
                  <StatTile label="Dead letters" value={formatNumber(data.services.depositEventMonitor.totals.deadLetterQueueSize)} />
                  <StatTile label="Retries" value={formatNumber(data.services.depositEventMonitor.totals.retryCount)} />
                  <StatTile label="Failed deposits" value={formatNumber(data.services.depositEventMonitor.totals.failedDeposits)} />
                  <StatTile label="Verification failures" value={formatNumber(data.services.depositEventMonitor.totals.verificationFailures)} />
                </div>
                <div className="grid gap-3 xl:grid-cols-2">
                  {data.services.depositEventMonitor.chains.map((chain) => (
                    <div key={chain.network} className="rounded-2xl border border-sidebar-border/70 bg-sidebar-accent/35 p-4 dark:border-white/10 dark:bg-black/15">
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <p className="font-semibold uppercase text-sidebar-foreground">{chain.network}</p>
                          <p className="mt-1 text-xs text-sidebar-foreground/45">{chain.transport}</p>
                        </div>
                        <StatusPill status={chain.status} />
                      </div>
                      <div className="mt-4 grid grid-cols-2 gap-3 text-xs text-sidebar-foreground/55 sm:grid-cols-4">
                        <div>
                          <p className="font-bold text-sidebar-foreground">{formatNumber(chain.currentBlock)}</p>
                          <p>Current block</p>
                        </div>
                        <div>
                          <p className="font-bold text-sidebar-foreground">{formatDuration(chain.rpcLatencyMs)}</p>
                          <p>RPC latency</p>
                        </div>
                        <div>
                          <p className="font-bold text-sidebar-foreground">{formatNumber(chain.reconnectCount)}</p>
                          <p>Reconnects</p>
                        </div>
                        <div>
                          <p className="font-bold text-sidebar-foreground">{formatNumber(chain.failedReconnects)}</p>
                          <p>Failures</p>
                        </div>
                        <div>
                          <p className="font-bold text-sidebar-foreground">{formatNumber(chain.eventsReceived)}</p>
                          <p>Events</p>
                        </div>
                        <div>
                          <p className="font-bold text-sidebar-foreground">{formatNumber(chain.depositsCredited)}</p>
                          <p>Credited</p>
                        </div>
                        <div>
                          <p className="font-bold text-sidebar-foreground">{formatNumber(chain.pendingConfirmations)}</p>
                          <p>Confirming</p>
                        </div>
                        <div>
                          <p className="font-bold text-sidebar-foreground">{formatNumber(chain.processingQueue)}</p>
                          <p>Queue</p>
                        </div>
                        <div>
                          <p className="font-bold text-sidebar-foreground">{formatNumber(chain.deadLetterQueueSize)}</p>
                          <p>Dead letters</p>
                        </div>
                        <div>
                          <p className="font-bold text-sidebar-foreground">{formatNumber(chain.retryCount)}</p>
                          <p>Retries</p>
                        </div>
                        <div>
                          <p className="font-bold text-sidebar-foreground">{formatNumber(chain.failedDeposits)}</p>
                          <p>Failed</p>
                        </div>
                        <div>
                          <p className="font-bold text-sidebar-foreground">{formatDuration(chain.averageProcessingLatencyMs)}</p>
                          <p>Avg latency</p>
                        </div>
                      </div>
                      <div className="mt-4 space-y-1 text-xs text-sidebar-foreground/45">
                        <p className={cn(chain.fallbackActive && 'font-semibold text-amber-700 dark:text-amber-200')}>
                          Fallback {chain.fallbackActive ? 'active - deposits still monitored by scanner' : 'inactive'}
                        </p>
                        <p>Heartbeat {formatDate(chain.lastHeartbeatAt)}</p>
                        <p>Last event {formatDate(chain.lastEventAt)}</p>
                        <p>Last deposit {formatDate(chain.lastDepositAt)}</p>
                        {chain.lastProcessedTx && (
                          <p className="font-mono">Last tx {chain.lastProcessedTx.slice(0, 10)}…{chain.lastProcessedTx.slice(-8)}</p>
                        )}
                        {chain.lastError && <p className="text-amber-700 dark:text-amber-200">{chain.lastError}</p>}
                      </div>
                    </div>
                  ))}
                </div>
                <div className="rounded-2xl border border-sidebar-border/70 bg-sidebar-accent/35 p-4 text-xs text-sidebar-foreground/55 dark:border-white/10 dark:bg-black/15">
                  <p>Worker PID {data.services.depositEventMonitor.processId ?? '—'} · Updated {formatDate(data.services.depositEventMonitor.updatedAt)}</p>
                  <p className="mt-1">
                    Memory RSS {formatNumber(data.services.depositEventMonitor.runtime.memoryRssMb)} MB · Heap {formatNumber(data.services.depositEventMonitor.runtime.memoryHeapUsedMb)} MB · Uptime {formatNumber(data.services.depositEventMonitor.runtime.uptimeSec)}s
                  </p>
                  <p className="mt-1">
                    CPU user {formatNumber(data.services.depositEventMonitor.runtime.cpuUserMs)} ms · system {formatNumber(data.services.depositEventMonitor.runtime.cpuSystemMs)} ms
                  </p>
                </div>
              </div>
            ) : (
              <div className="rounded-2xl border border-amber-200/80 bg-amber-50/70 p-4 text-sm font-medium text-amber-900 dark:border-amber-400/20 dark:bg-amber-400/10 dark:text-amber-100">
                No event monitor heartbeat found. Start the production worker or rely on existing scanner fallback.
              </div>
            )}
          </section>

          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {statTiles.map(([label, value]) => (
              <StatTile key={label} label={label} value={value} />
            ))}
          </div>

          <div className="grid gap-6 xl:grid-cols-[0.9fr_1.1fr]">
            <section className="rounded-2xl border border-sidebar-border/80 bg-white p-5 shadow-sm dark:border-white/10 dark:bg-white/[0.035]">
              <div className="mb-4 flex items-center gap-2">
                <AlertTriangle className="h-5 w-5 text-amber-600" />
                <p className="font-semibold text-sidebar-foreground">Alerts</p>
              </div>
              {data.alerts.length ? (
                <div className="space-y-3">
                  {data.alerts.map((alert) => (
                    <div key={`${alert.title}-${alert.detail}`} className="rounded-2xl border border-amber-200/80 bg-amber-50/70 p-3 dark:border-amber-400/20 dark:bg-amber-400/10">
                      <p className="text-sm font-semibold text-amber-900 dark:text-amber-100">{alert.title}</p>
                      <p className="mt-1 text-xs text-amber-800/75 dark:text-amber-100/70">{alert.detail}</p>
                      {alert.action && (
                        <p className="mt-2 text-xs font-semibold text-amber-900 dark:text-amber-100">Action: {alert.action}</p>
                      )}
                    </div>
                  ))}
                </div>
              ) : (
                <div className="rounded-2xl border border-emerald-200 bg-emerald-50/70 p-4 text-sm font-medium text-emerald-800 dark:border-emerald-400/20 dark:bg-emerald-400/10 dark:text-emerald-100">
                  No active alerts.
                </div>
              )}
            </section>

            <section className="rounded-2xl border border-sidebar-border/80 bg-white p-5 shadow-sm dark:border-white/10 dark:bg-white/[0.035]">
              <div className="mb-4 flex items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  <Activity className="h-5 w-5 text-sidebar-primary" />
                  <p className="font-semibold text-sidebar-foreground">Recent Activity</p>
                </div>
                <span className="text-xs font-medium text-sidebar-foreground/45">Latest 50</span>
              </div>
              <div className="max-h-[560px] space-y-2 overflow-y-auto pr-1">
                {data.recentActivity.length ? (
                  data.recentActivity.map((row) => (
                    <div key={row.id} className="flex items-start justify-between gap-4 rounded-2xl border border-sidebar-border/60 bg-sidebar-accent/30 p-3 dark:border-white/10 dark:bg-black/15">
                      <div className="min-w-0">
                        <p className="truncate text-sm font-semibold text-sidebar-foreground">{row.type}</p>
                        <p className="mt-0.5 text-xs text-sidebar-foreground/48">
                          {[row.status, row.network, row.txHash ? `${row.txHash.slice(0, 8)}…${row.txHash.slice(-6)}` : null].filter(Boolean).join(' · ')}
                        </p>
                      </div>
                      <div className="shrink-0 text-right">
                        {typeof row.amount === 'number' && <p className="text-sm font-semibold text-sidebar-primary">{formatNumber(row.amount)}</p>}
                        <p className="mt-0.5 text-xs text-sidebar-foreground/42">{formatDate(row.at)}</p>
                      </div>
                    </div>
                  ))
                ) : (
                  <p className="rounded-2xl bg-sidebar-accent/45 p-4 text-sm text-sidebar-foreground/55">No recent activity found.</p>
                )}
              </div>
            </section>
          </div>

          <section className="grid gap-4 md:grid-cols-3">
            <HealthCard
              title="Queue"
              status={data.services.queue.available ? 'healthy' : 'unknown'}
              icon={Timer}
              primary={
                data.services.queue.available
                  ? `${data.services.queue.jobsWaiting} waiting · ${data.services.queue.jobsFailed} failed`
                  : 'No queue data source configured'
              }
              secondary={data.services.queue.available ? `Retries ${formatNumber(data.services.queue.retryCount)}` : 'No queue values are estimated'}
            />
            <HealthCard
              title="Background Jobs"
              status={data.services.backgroundJobs.currentStatus}
              icon={Clock}
              primary={`Last success ${formatDate(data.services.backgroundJobs.lastSuccessfulExecution)}`}
              secondary="No scheduler heartbeat source is configured"
            />
            <HealthCard
              title="Operators"
              status="unknown"
              icon={Users}
              primary="Admin presence source unavailable"
              secondary="Not estimated from general user sessions"
            />
          </section>
        </div>
      ) : null}
    </>
  )
}
