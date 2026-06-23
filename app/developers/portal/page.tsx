'use client'

import { useCallback, useEffect, useMemo, useState } from 'react'
import type React from 'react'
import Link from 'next/link'
import {
  Activity,
  ArrowRight,
  BarChart3,
  BookOpenText,
  Braces,
  CheckCircle2,
  Copy,
  Globe2,
  KeyRound,
  Loader2,
  LockKeyhole,
  Plus,
  RefreshCw,
  RotateCcw,
  Settings,
  ShieldCheck,
  TerminalSquare,
  Trash2,
  Users,
  Webhook,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { Label } from '@/components/ui/label'
import { BrandMark } from '@/components/brand-mark'
import { BrandWordmark } from '@/components/brand-wordmark'
import { ThemeToggle } from '@/components/theme-toggle'
import type {
  DeveloperApiKey,
  DeveloperSandboxRun,
  DeveloperWebhookEndpoint,
  DeveloperWorkspace,
} from '@/lib/developers'

type PortalTab =
  | 'overview'
  | 'keys'
  | 'playground'
  | 'sandbox'
  | 'webhooks'
  | 'analytics'
  | 'team'
  | 'settings'
  | 'support'

type PortalData = {
  workspace: DeveloperWorkspace | null
  members: unknown[]
  keys: DeveloperApiKey[]
  webhooks: DeveloperWebhookEndpoint[]
  runs: DeveloperSandboxRun[]
  analytics: {
    summary: {
      activeKeys: number
      webhookEndpoints: number
      sandboxRuns: number
      completedSandboxRuns: number
      totalSandboxInr: number
      successRate: number
      apiEvents: number
    }
    audit: { id: string; action: string; created_at: string }[]
  } | null
  invites: unknown[]
}

const emptyData: PortalData = {
  workspace: null,
  members: [],
  keys: [],
  webhooks: [],
  runs: [],
  analytics: null,
  invites: [],
}

const navItems: { id: PortalTab; label: string; icon: typeof Activity }[] = [
  { id: 'overview', label: 'Overview', icon: Activity },
  { id: 'keys', label: 'API Keys', icon: KeyRound },
  { id: 'playground', label: 'API Playground', icon: Braces },
  { id: 'sandbox', label: 'Sandbox', icon: TerminalSquare },
  { id: 'webhooks', label: 'Webhooks', icon: Webhook },
  { id: 'analytics', label: 'Analytics', icon: BarChart3 },
  { id: 'team', label: 'Team Members', icon: Users },
  { id: 'settings', label: 'Settings', icon: Settings },
  { id: 'support', label: 'Production Access', icon: BookOpenText },
]

async function api<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(path, {
    ...init,
    headers: {
      'Content-Type': 'application/json',
      ...(init?.headers ?? {}),
    },
  })
  const data = await response.json().catch(() => ({}))
  if (!response.ok) {
    const message =
      typeof data?.error === 'string'
        ? data.error
        : typeof data?.error?.message === 'string'
          ? data.error.message
          : 'Request failed.'
    throw new Error(message)
  }
  return data as T
}

function StatCard({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-[1.35rem] border border-[var(--dashboard-panel-border)] bg-[var(--dashboard-panel-bg)] p-4 shadow-sm">
      <p className="text-xs font-bold uppercase tracking-[0.14em] text-sidebar-foreground/45">
        {label}
      </p>
      <p className="mt-3 text-2xl font-extrabold tracking-[-0.04em] text-sidebar-foreground">
        {value}
      </p>
    </div>
  )
}

function StatusBadge({ status }: { status: string }) {
  const approved = status === 'approved' || status === 'completed' || status === 'active'
  const pending = status === 'pending' || status === 'processing' || status === 'deposit_detected'
  return (
    <span
      className={[
        'inline-flex items-center rounded-full px-2.5 py-1 text-[11px] font-bold uppercase tracking-[0.1em] ring-1',
        approved
          ? 'bg-emerald-500/10 text-emerald-600 ring-emerald-500/20 dark:text-emerald-300'
          : pending
            ? 'bg-amber-500/10 text-amber-700 ring-amber-500/20 dark:text-amber-300'
            : 'bg-sidebar-accent text-sidebar-foreground/55 ring-sidebar-border',
      ].join(' ')}
    >
      {status.replaceAll('_', ' ')}
    </span>
  )
}

export default function DeveloperPortalPage() {
  const [active, setActive] = useState<PortalTab>('overview')
  const [data, setData] = useState<PortalData>(emptyData)
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [revealedSecret, setRevealedSecret] = useState<string | null>(null)

  const load = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const workspace = await api<{ workspace: DeveloperWorkspace; members: unknown[] }>(
        '/api/developers/workspace',
      )
      const results = await Promise.allSettled([
        api<{ keys: DeveloperApiKey[] }>('/api/developers/api-keys'),
        api<{ webhooks: DeveloperWebhookEndpoint[] }>('/api/developers/webhooks'),
        api<{ runs: DeveloperSandboxRun[] }>('/api/developers/sandbox'),
        api<PortalData['analytics']>('/api/developers/analytics'),
        api<{ members: unknown[]; invites: unknown[] }>('/api/developers/team'),
      ])
      const [keysResult, webhooksResult, sandboxResult, analyticsResult, teamResult] = results
      const unavailable = results.filter((result) => result.status === 'rejected').length
      setData({
        workspace: workspace.workspace,
        members: teamResult.status === 'fulfilled' ? teamResult.value.members : [],
        keys: keysResult.status === 'fulfilled' ? keysResult.value.keys : [],
        webhooks: webhooksResult.status === 'fulfilled' ? webhooksResult.value.webhooks : [],
        runs: sandboxResult.status === 'fulfilled' ? sandboxResult.value.runs : [],
        analytics: analyticsResult.status === 'fulfilled' ? analyticsResult.value : null,
        invites: teamResult.status === 'fulfilled' ? teamResult.value.invites : [],
      })
      if (unavailable) {
        setError(`${unavailable} portal section${unavailable === 1 ? ' is' : 's are'} temporarily unavailable. Retry shortly; available sections remain usable.`)
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not load developer portal.')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    void load()
  }, [load])

  const summary = data.analytics?.summary
  const workspace = data.workspace
  const isApproved = workspace?.approval_status === 'approved' && workspace.production_enabled

  const handleCreateKey = async (environment: 'sandbox' | 'production') => {
    setBusy(`key-${environment}`)
    setNotice(null)
    setError(null)
    try {
      const response = await api<{ key: DeveloperApiKey; secret: string }>(
        '/api/developers/api-keys',
        {
          method: 'POST',
          body: JSON.stringify({
            environment,
            name: `${environment === 'production' ? 'Production' : 'Sandbox'} key`,
          }),
        },
      )
      setRevealedSecret(response.secret)
      setNotice('API key created. Copy the secret now; AMOTCX will not show it again.')
      await load()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not create API key.')
    } finally {
      setBusy(null)
    }
  }

  const handleKeyAction = async (id: string, action: 'revoke' | 'rotate') => {
    setBusy(`${action}-${id}`)
    setNotice(null)
    setError(null)
    try {
      const response = await api<{ key: DeveloperApiKey; secret?: string }>(
        `/api/developers/api-keys/${id}/${action}`,
        { method: 'POST' },
      )
      if (response.secret) {
        setRevealedSecret(response.secret)
        setNotice('API key rotated. Copy the new secret now.')
      } else {
        setNotice('API key revoked.')
      }
      await load()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not update API key.')
    } finally {
      setBusy(null)
    }
  }

  const copySecret = async () => {
    if (!revealedSecret) return
    await navigator.clipboard.writeText(revealedSecret)
    setNotice('Secret copied.')
  }

  const orderedRuns = useMemo(() => data.runs.slice(0, 8), [data.runs])

  return (
    <div className="min-h-screen bg-[var(--dashboard-bg)] text-sidebar-foreground">
      <div className="fixed inset-y-0 left-0 z-30 hidden w-64 flex-col border-r border-[var(--dashboard-border-soft)] bg-[var(--dashboard-shell)] lg:flex">
        <div className="flex h-20 items-center gap-3 px-5">
          <BrandMark size="md" />
          <div>
            <BrandWordmark className="text-base font-bold" />
            <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-sidebar-foreground/35">
              Developers
            </p>
          </div>
        </div>
        <nav className="flex-1 space-y-1 px-3">
          {navItems.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setActive(item.id)}
              className={[
                'flex w-full items-center gap-3 rounded-2xl px-3 py-3 text-left text-sm font-bold transition-all duration-150 active:scale-[0.985]',
                active === item.id
                  ? 'bg-[var(--dashboard-navigating)] text-sidebar-foreground shadow-sm'
                  : 'text-sidebar-foreground/55 hover:bg-[var(--dashboard-shell-soft)] hover:text-sidebar-foreground',
              ].join(' ')}
            >
              <item.icon className="h-4 w-4 text-sidebar-primary" />
              {item.label}
            </button>
          ))}
        </nav>
        <div className="border-t border-[var(--dashboard-border-soft)] p-4">
          <div className="mb-3 flex items-center justify-between rounded-2xl bg-[var(--dashboard-shell-soft)] p-3">
            <span className="text-xs font-bold text-sidebar-foreground/55">Appearance</span>
            <ThemeToggle />
          </div>
          <Button asChild variant="outline" className="w-full rounded-2xl border-[var(--dashboard-border-soft)]">
            <Link href="/dashboard">Back to app</Link>
          </Button>
        </div>
      </div>

      <header className="sticky top-0 z-20 border-b border-[var(--dashboard-border-soft)] bg-[var(--dashboard-shell)] px-4 py-3 backdrop-blur lg:hidden">
        <div className="flex items-center justify-between gap-3">
          <Link href="/developers" className="flex items-center gap-2">
            <BrandMark size="sm" />
            <span className="font-bold">Developers</span>
          </Link>
          <ThemeToggle />
        </div>
        <div className="mt-3 flex gap-2 overflow-x-auto pb-1">
          {navItems.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setActive(item.id)}
              className={[
                'shrink-0 rounded-full px-3 py-2 text-xs font-bold',
                active === item.id
                  ? 'bg-sidebar-primary text-sidebar-primary-foreground'
                  : 'bg-[var(--dashboard-shell-soft)] text-sidebar-foreground/60',
              ].join(' ')}
            >
              {item.label}
            </button>
          ))}
        </div>
      </header>

      <main className="lg:pl-64">
        <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
          {loading ? (
            <div className="flex min-h-[60vh] items-center justify-center">
              <div className="rounded-3xl border border-[var(--dashboard-panel-border)] bg-[var(--dashboard-panel-bg)] p-6 shadow-sm">
                <Loader2 className="mx-auto h-6 w-6 animate-spin text-sidebar-primary" />
                <p className="mt-3 text-sm font-semibold text-sidebar-foreground/60">
                  Loading developer workspace…
                </p>
              </div>
            </div>
          ) : (
            <div className="space-y-5">
              <div className="rounded-[1.7rem] border border-[var(--dashboard-panel-border)] bg-[var(--dashboard-panel-bg)] p-5 shadow-[var(--dashboard-panel-shadow)] sm:p-6">
                <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
                  <div>
                    <div className="inline-flex items-center gap-2 rounded-full bg-[var(--dashboard-chip-bg)] px-3 py-1 text-[11px] font-bold uppercase tracking-[0.14em] text-sidebar-foreground/50 ring-1 ring-[var(--dashboard-chip-border)]">
                      <ShieldCheck className="h-3.5 w-3.5 text-sidebar-primary" />
                      Developer workspace
                    </div>
                    <h1 className="mt-4 text-3xl font-extrabold tracking-[-0.04em] sm:text-5xl">
                      {workspace?.name ?? 'AMOTCX Developer Portal'}
                    </h1>
                    <p className="mt-2 max-w-2xl text-sidebar-foreground/55">
                      Test authenticated Rates and Quotes APIs, validate your sandbox integration,
                      and request production access. No live funds move in this environment.
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <StatusBadge status={workspace?.approval_status ?? 'sandbox'} />
                    <Button asChild variant="outline" className="rounded-2xl">
                      <Link href="/developers/docs">Docs</Link>
                    </Button>
                  </div>
                </div>
              </div>

              {notice && (
                <div className="rounded-2xl border border-emerald-500/20 bg-emerald-500/10 px-4 py-3 text-sm font-semibold text-emerald-700 dark:text-emerald-200">
                  {notice}
                </div>
              )}
              {error && (
                <div className="rounded-2xl border border-rose-500/20 bg-rose-500/10 px-4 py-3 text-sm font-semibold text-rose-700 dark:text-rose-200">
                  {error}
                </div>
              )}
              {revealedSecret && (
                <div className="rounded-[1.35rem] border border-amber-500/25 bg-amber-500/10 p-4">
                  <p className="text-sm font-bold text-amber-700 dark:text-amber-200">
                    One-time secret. Store it now.
                  </p>
                  <div className="mt-3 flex flex-col gap-2 sm:flex-row">
                    <code className="min-w-0 flex-1 overflow-x-auto rounded-2xl bg-black/80 px-4 py-3 text-xs text-white">
                      {revealedSecret}
                    </code>
                    <Button onClick={copySecret} className="rounded-2xl bg-sidebar-primary hover:bg-sidebar-primary/90">
                      <Copy className="h-4 w-4" />
                      Copy
                    </Button>
                  </div>
                </div>
              )}

              {active === 'overview' && (
                <div className="space-y-5">
                  <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                    <StatCard label="Active keys" value={String(summary?.activeKeys ?? 0)} />
                    <StatCard label="Webhook endpoints" value={String(summary?.webhookEndpoints ?? 0)} />
                    <StatCard label="Sandbox runs" value={String(summary?.sandboxRuns ?? 0)} />
                    <StatCard label="Success rate" value={`${summary?.successRate ?? 0}%`} />
                  </div>
                  <div className="grid gap-5 lg:grid-cols-2">
                    <PortalPanel title="Quick start" icon={CheckCircle2}>
                      {[
                        ['1', 'Generate a sandbox key', 'keys'],
                        ['2', 'Test Rates and Quotes', 'playground'],
                        ['3', 'Read the integration docs', 'docs'],
                        ['4', 'Request production access', 'support'],
                      ].map(([number, label, target]) => (
                        <button
                          key={number}
                          type="button"
                          onClick={() => target === 'docs' ? window.location.assign('/developers/docs') : setActive(target as PortalTab)}
                          className="flex w-full items-center gap-3 rounded-2xl bg-[var(--dashboard-chip-bg)] p-3 text-left transition-colors hover:bg-[var(--dashboard-navigating)]"
                        >
                          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-sidebar-primary text-xs font-extrabold text-sidebar-primary-foreground">
                            {number}
                          </span>
                          <span className="flex-1 text-sm font-bold">{label}</span>
                          <ArrowRight className="h-4 w-4 text-sidebar-foreground/35" />
                        </button>
                      ))}
                    </PortalPanel>
                    <PortalPanel title="Recent sandbox activity" icon={TerminalSquare}>
                      {orderedRuns.length ? (
                        orderedRuns.map((run) => <RunRow key={run.id} run={run} />)
                      ) : (
                        <EmptyText text="Create a sandbox simulation to see lifecycle activity." />
                      )}
                    </PortalPanel>
                  </div>
                </div>
              )}

              {active === 'keys' && (
                <KeysPanel
                  keys={data.keys}
                  busy={busy}
                  isApproved={isApproved}
                  onCreate={handleCreateKey}
                  onAction={handleKeyAction}
                />
              )}

              {active === 'playground' && (
                <PlaygroundPanel initialSecret={revealedSecret} />
              )}

              {active === 'sandbox' && (
                <SandboxPanel
                  runs={data.runs}
                  busy={busy}
                  setBusy={setBusy}
                  setError={setError}
                  setNotice={setNotice}
                  reload={load}
                />
              )}

              {active === 'webhooks' && (
                <WebhooksPanel
                  webhooks={data.webhooks}
                  busy={busy}
                  setBusy={setBusy}
                  setError={setError}
                  setNotice={setNotice}
                  setRevealedSecret={setRevealedSecret}
                  reload={load}
                />
              )}

              {active === 'analytics' && (
                <AnalyticsPanel data={data} />
              )}

              {active === 'team' && (
                <TeamPanel
                  members={data.members}
                  invites={data.invites}
                  busy={busy}
                  setBusy={setBusy}
                  setError={setError}
                  setNotice={setNotice}
                  reload={load}
                />
              )}

              {active === 'settings' && (
                <SettingsPanel
                  workspace={workspace}
                  busy={busy}
                  setBusy={setBusy}
                  setError={setError}
                  setNotice={setNotice}
                  reload={load}
                />
              )}

              {active === 'support' && (
                <SupportPanel
                  workspace={workspace}
                  busy={busy}
                  setBusy={setBusy}
                  setError={setError}
                  setNotice={setNotice}
                  reload={load}
                />
              )}
            </div>
          )}
        </div>
      </main>
    </div>
  )
}

function PortalPanel({
  title,
  icon: Icon,
  children,
}: {
  title: string
  icon: typeof Activity
  children: React.ReactNode
}) {
  return (
    <section className="rounded-[1.5rem] border border-[var(--dashboard-panel-border)] bg-[var(--dashboard-panel-bg)] p-4 shadow-sm sm:p-5">
      <div className="mb-4 flex items-center gap-2">
        <Icon className="h-5 w-5 text-sidebar-primary" />
        <h2 className="text-lg font-extrabold tracking-[-0.02em]">{title}</h2>
      </div>
      <div className="space-y-3">{children}</div>
    </section>
  )
}

function EmptyText({ text }: { text: string }) {
  return (
    <div className="rounded-2xl bg-[var(--dashboard-chip-bg)] p-5 text-sm font-semibold text-sidebar-foreground/50">
      {text}
    </div>
  )
}

function RunRow({ run }: { run: DeveloperSandboxRun }) {
  return (
    <div className="flex items-center justify-between gap-3 rounded-2xl bg-[var(--dashboard-chip-bg)] p-3">
      <div>
        <p className="text-sm font-extrabold">{run.asset} {Number(run.amount).toLocaleString('en-IN')}</p>
        <p className="text-xs text-sidebar-foreground/45">
          {run.network.toUpperCase()} · ₹{Number(run.inr_amount).toLocaleString('en-IN')}
        </p>
      </div>
      <StatusBadge status={run.status} />
    </div>
  )
}

function KeysPanel({
  keys,
  busy,
  isApproved,
  onCreate,
  onAction,
}: {
  keys: DeveloperApiKey[]
  busy: string | null
  isApproved: boolean
  onCreate: (environment: 'sandbox' | 'production') => Promise<void>
  onAction: (id: string, action: 'revoke' | 'rotate') => Promise<void>
}) {
  return (
    <PortalPanel title="API Keys" icon={KeyRound}>
      <div className="grid gap-3 sm:grid-cols-2">
        <Button
          onClick={() => void onCreate('sandbox')}
          disabled={busy === 'key-sandbox'}
          className="h-12 rounded-2xl bg-sidebar-primary hover:bg-sidebar-primary/90"
        >
          {busy === 'key-sandbox' ? <Loader2 className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4" />}
          Generate sandbox key
        </Button>
        <Button
          onClick={() => void onCreate('production')}
          disabled={!isApproved || busy === 'key-production'}
          variant="outline"
          className="h-12 rounded-2xl"
        >
          <LockKeyhole className="h-4 w-4" />
          Generate production key
        </Button>
      </div>
      {!isApproved && (
        <p className="rounded-2xl bg-amber-500/10 p-3 text-sm font-semibold text-amber-700 dark:text-amber-200">
          Production keys unlock after admin approval. Sandbox keys are available now.
        </p>
      )}
      <div className="space-y-3">
        {keys.length ? (
          keys.map((key) => (
            <div key={key.id} className="rounded-2xl border border-[var(--dashboard-panel-border)] bg-[var(--dashboard-chip-bg)] p-4">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <p className="font-extrabold">{key.name}</p>
                  <p className="mt-1 text-xs text-sidebar-foreground/45">
                    {key.environment} · {key.key_prefix}•••• · created {new Date(key.created_at).toLocaleDateString('en-IN')}
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <StatusBadge status={key.status} />
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={key.status === 'revoked' || busy === `rotate-${key.id}`}
                    onClick={() => void onAction(key.id, 'rotate')}
                    className="rounded-xl"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    Rotate
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={key.status === 'revoked' || busy === `revoke-${key.id}`}
                    onClick={() => void onAction(key.id, 'revoke')}
                    className="rounded-xl"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    Revoke
                  </Button>
                </div>
              </div>
            </div>
          ))
        ) : (
          <EmptyText text="No API keys yet. Generate a sandbox key to begin." />
        )}
      </div>
    </PortalPanel>
  )
}

function PlaygroundPanel({ initialSecret }: { initialSecret: string | null }) {
  const [secret, setSecret] = useState(initialSecret?.startsWith('amx_sandbox_sk_') ? initialSecret : '')
  const [endpoint, setEndpoint] = useState<'rates' | 'quotes'>('rates')
  const [amount, setAmount] = useState('1000')
  const [asset, setAsset] = useState('USDT')
  const [network, setNetwork] = useState('trc20')
  const [payoutMethod, setPayoutMethod] = useState('BANK')
  const [responseBody, setResponseBody] = useState<Record<string, unknown> | null>(null)
  const [responseStatus, setResponseStatus] = useState<number | null>(null)
  const [latency, setLatency] = useState<number | null>(null)
  const [running, setRunning] = useState(false)

  useEffect(() => {
    if (initialSecret?.startsWith('amx_sandbox_sk_')) setSecret(initialSecret)
  }, [initialSecret])

  useEffect(() => {
    if (asset === 'USDC') setNetwork('base')
    if (asset === 'USDT' && network === 'base') setNetwork('trc20')
  }, [asset, network])

  const execute = async () => {
    setRunning(true)
    setResponseBody(null)
    setResponseStatus(null)
    const startedAt = performance.now()
    try {
      const isQuote = endpoint === 'quotes'
      const response = await fetch(`/api/developers/${endpoint}`, {
        method: isQuote ? 'POST' : 'GET',
        headers: {
          Authorization: `Bearer ${secret.trim()}`,
          ...(isQuote ? { 'Content-Type': 'application/json' } : {}),
        },
        body: isQuote
          ? JSON.stringify({ amount: Number(amount), asset, network, payoutMethod })
          : undefined,
      })
      const body = (await response.json().catch(() => ({
        error: { code: 'invalid_response', message: 'The API returned an unreadable response.' },
      }))) as Record<string, unknown>
      setResponseStatus(response.status)
      setResponseBody(body)
    } catch {
      setResponseStatus(0)
      setResponseBody({
        error: { code: 'network_error', message: 'The request could not reach the sandbox API.' },
      })
    } finally {
      setLatency(Math.round(performance.now() - startedAt))
      setRunning(false)
    }
  }

  const requestPreview = endpoint === 'rates'
    ? `curl ${typeof window === 'undefined' ? '' : window.location.origin}/api/developers/rates \\\n  -H "Authorization: Bearer amx_sandbox_sk_••••"`
    : `curl -X POST ${typeof window === 'undefined' ? '' : window.location.origin}/api/developers/quotes \\\n  -H "Authorization: Bearer amx_sandbox_sk_••••" \\\n  -H "Content-Type: application/json" \\\n  -d '${JSON.stringify({ amount: Number(amount), asset, network, payoutMethod })}'`

  return (
    <PortalPanel title="API Playground" icon={Braces}>
      <div className="grid gap-4 lg:grid-cols-[0.85fr_1.15fr]">
        <div className="space-y-4 rounded-2xl bg-[var(--dashboard-chip-bg)] p-4">
          <div>
            <Label className="text-xs font-bold uppercase tracking-[0.12em] text-sidebar-foreground/45">
              Sandbox API key
            </Label>
            <Input
              type="password"
              value={secret}
              onChange={(event) => setSecret(event.target.value)}
              placeholder="amx_sandbox_sk_..."
              autoComplete="off"
              spellCheck={false}
              className="mt-2 rounded-xl"
            />
            <p className="mt-2 text-xs text-sidebar-foreground/45">
              Kept only in this page&apos;s memory. It is cleared when you refresh or leave.
            </p>
          </div>
          <div>
            <Label className="text-xs font-bold uppercase tracking-[0.12em] text-sidebar-foreground/45">
              Endpoint
            </Label>
            <div className="mt-2 grid grid-cols-2 gap-2">
              {(['rates', 'quotes'] as const).map((value) => (
                <button
                  key={value}
                  type="button"
                  onClick={() => setEndpoint(value)}
                  className={[
                    'h-11 rounded-xl text-sm font-bold transition-colors',
                    endpoint === value
                      ? 'bg-sidebar-primary text-sidebar-primary-foreground'
                      : 'border border-[var(--dashboard-panel-border)] bg-[var(--dashboard-panel-bg)]',
                  ].join(' ')}
                >
                  {value === 'rates' ? 'GET Rates' : 'POST Quote'}
                </button>
              ))}
            </div>
          </div>
          {endpoint === 'quotes' && (
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <Label>Amount</Label>
                <Input inputMode="decimal" value={amount} onChange={(event) => setAmount(event.target.value)} className="mt-2 rounded-xl" />
              </div>
              <div>
                <Label>Asset</Label>
                <select value={asset} onChange={(event) => setAsset(event.target.value)} className="mt-2 h-11 w-full rounded-xl border border-[var(--dashboard-panel-border)] bg-[var(--dashboard-panel-bg)] px-3 text-sm">
                  <option value="USDT">USDT</option>
                  <option value="USDC">USDC</option>
                </select>
              </div>
              <div>
                <Label>Network</Label>
                <select value={network} onChange={(event) => setNetwork(event.target.value)} className="mt-2 h-11 w-full rounded-xl border border-[var(--dashboard-panel-border)] bg-[var(--dashboard-panel-bg)] px-3 text-sm">
                  {(asset === 'USDC' ? ['base'] : ['trc20', 'bep20', 'erc20', 'sol']).map((value) => (
                    <option key={value} value={value}>{value.toUpperCase()}</option>
                  ))}
                </select>
              </div>
              <div>
                <Label>Payout method</Label>
                <select value={payoutMethod} onChange={(event) => setPayoutMethod(event.target.value)} className="mt-2 h-11 w-full rounded-xl border border-[var(--dashboard-panel-border)] bg-[var(--dashboard-panel-bg)] px-3 text-sm">
                  <option value="BANK">Bank</option>
                  <option value="UPI">UPI</option>
                </select>
              </div>
            </div>
          )}
          <Button
            onClick={() => void execute()}
            disabled={running || !secret.trim()}
            className="h-12 w-full rounded-xl bg-sidebar-primary hover:bg-sidebar-primary/90"
          >
            {running ? <Loader2 className="h-4 w-4 animate-spin" /> : <TerminalSquare className="h-4 w-4" />}
            Execute request
          </Button>
        </div>

        <div className="min-w-0 space-y-3">
          <div className="overflow-x-auto rounded-2xl bg-[#0b1015] p-4 text-xs leading-6 text-[#d7e0e8]">
            <pre><code>{requestPreview}</code></pre>
          </div>
          <div className="min-h-64 overflow-x-auto rounded-2xl bg-[#0b1015] p-4 text-xs leading-6 text-[#d7e0e8]">
            <div className="mb-3 flex items-center justify-between border-b border-white/10 pb-3 text-[11px] font-bold uppercase tracking-[0.12em] text-white/45">
              <span>Response</span>
              <span>{responseStatus === null ? 'Not run' : `${responseStatus || 'Network error'} · ${latency}ms`}</span>
            </div>
            <pre><code>{responseBody ? JSON.stringify(responseBody, null, 2) : '// Execute a request to inspect the sandbox response.'}</code></pre>
          </div>
        </div>
      </div>
    </PortalPanel>
  )
}

function SandboxPanel({
  runs,
  busy,
  setBusy,
  setError,
  setNotice,
  reload,
}: {
  runs: DeveloperSandboxRun[]
  busy: string | null
  setBusy: (value: string | null) => void
  setError: (value: string | null) => void
  setNotice: (value: string | null) => void
  reload: () => Promise<void>
}) {
  const [amount, setAmount] = useState('1000')
  const [asset, setAsset] = useState('USDT')
  const [network, setNetwork] = useState('trc20')

  useEffect(() => {
    if (asset === 'USDC') setNetwork('base')
    if (asset === 'USDT' && network === 'base') setNetwork('trc20')
  }, [asset, network])

  const createRun = async () => {
    setBusy('sandbox-create')
    setError(null)
    setNotice(null)
    try {
      await api('/api/developers/sandbox', {
        method: 'POST',
        body: JSON.stringify({ amount: Number(amount), asset, network, payoutMethod: 'BANK' }),
      })
      setNotice('Sandbox simulation created.')
      await reload()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not create sandbox simulation.')
    } finally {
      setBusy(null)
    }
  }

  const advance = async (id: string) => {
    setBusy(`advance-${id}`)
    setError(null)
    setNotice(null)
    try {
      await api(`/api/developers/sandbox/${id}/advance`, { method: 'POST' })
      setNotice('Sandbox status advanced.')
      await reload()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not advance sandbox simulation.')
    } finally {
      setBusy(null)
    }
  }

  return (
    <PortalPanel title="Sandbox" icon={TerminalSquare}>
      <div className="grid gap-3 rounded-2xl bg-[var(--dashboard-chip-bg)] p-4 sm:grid-cols-4">
        <div>
          <Label className="text-xs font-bold uppercase tracking-[0.12em] text-sidebar-foreground/45">Amount</Label>
          <Input value={amount} onChange={(e) => setAmount(e.target.value)} className="mt-2 rounded-xl" inputMode="decimal" />
        </div>
        <div>
          <Label className="text-xs font-bold uppercase tracking-[0.12em] text-sidebar-foreground/45">Asset</Label>
          <select value={asset} onChange={(e) => setAsset(e.target.value)} className="mt-2 h-9 w-full rounded-xl border border-[var(--dashboard-panel-border)] bg-[var(--dashboard-panel-bg)] px-3 text-sm">
            {['USDT', 'USDC'].map((item) => <option key={item}>{item}</option>)}
          </select>
        </div>
        <div>
          <Label className="text-xs font-bold uppercase tracking-[0.12em] text-sidebar-foreground/45">Network</Label>
          <select value={network} onChange={(e) => setNetwork(e.target.value)} className="mt-2 h-9 w-full rounded-xl border border-[var(--dashboard-panel-border)] bg-[var(--dashboard-panel-bg)] px-3 text-sm">
            {(asset === 'USDC' ? ['base'] : ['trc20', 'bep20', 'erc20', 'sol']).map((item) => <option key={item} value={item}>{item.toUpperCase()}</option>)}
          </select>
        </div>
        <Button onClick={() => void createRun()} disabled={busy === 'sandbox-create'} className="self-end rounded-xl bg-sidebar-primary hover:bg-sidebar-primary/90">
          {busy === 'sandbox-create' ? <Loader2 className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4" />}
          Create
        </Button>
      </div>
      <div className="space-y-3">
        {runs.length ? runs.map((run) => (
          <div key={run.id} className="rounded-2xl border border-[var(--dashboard-panel-border)] bg-[var(--dashboard-chip-bg)] p-4">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <RunRow run={run} />
              <Button
                variant="outline"
                disabled={['completed', 'failed'].includes(run.status) || busy === `advance-${run.id}`}
                onClick={() => void advance(run.id)}
                className="rounded-xl"
              >
                Advance
                <ArrowRight className="h-4 w-4" />
              </Button>
            </div>
          </div>
        )) : <EmptyText text="No sandbox runs yet." />}
      </div>
    </PortalPanel>
  )
}

function WebhooksPanel({
  webhooks,
  busy,
  setBusy,
  setError,
  setNotice,
  setRevealedSecret,
  reload,
}: {
  webhooks: DeveloperWebhookEndpoint[]
  busy: string | null
  setBusy: (value: string | null) => void
  setError: (value: string | null) => void
  setNotice: (value: string | null) => void
  setRevealedSecret: (value: string | null) => void
  reload: () => Promise<void>
}) {
  const [url, setUrl] = useState('')
  const [description, setDescription] = useState('')

  const createWebhook = async () => {
    setBusy('webhook-create')
    setError(null)
    setNotice(null)
    try {
      const response = await api<{ secret: string }>('/api/developers/webhooks', {
        method: 'POST',
        body: JSON.stringify({ url, description, environment: 'sandbox' }),
      })
      setRevealedSecret(response.secret)
      setUrl('')
      setDescription('')
      setNotice('Webhook endpoint saved. Copy the signing secret now.')
      await reload()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save webhook.')
    } finally {
      setBusy(null)
    }
  }

  const rotateSecret = async (id: string) => {
    setBusy(`webhook-rotate-${id}`)
    setError(null)
    setNotice(null)
    try {
      const response = await api<{ secret: string }>(`/api/developers/webhooks/${id}/rotate-secret`, {
        method: 'POST',
      })
      setRevealedSecret(response.secret)
      setNotice('Webhook secret rotated. Copy it now.')
      await reload()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not rotate webhook secret.')
    } finally {
      setBusy(null)
    }
  }

  return (
    <PortalPanel title="Webhooks" icon={Webhook}>
      <div className="grid gap-3 rounded-2xl bg-[var(--dashboard-chip-bg)] p-4 sm:grid-cols-[1fr_0.7fr_auto]">
        <Input value={url} onChange={(e) => setUrl(e.target.value)} placeholder="https://yourapp.com/webhooks/amotcx" className="rounded-xl" />
        <Input value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Description" className="rounded-xl" />
        <Button onClick={() => void createWebhook()} disabled={busy === 'webhook-create'} className="rounded-xl bg-sidebar-primary hover:bg-sidebar-primary/90">
          Save endpoint
        </Button>
      </div>
      <div className="space-y-3">
        {webhooks.length ? webhooks.map((webhook) => (
          <div key={webhook.id} className="rounded-2xl border border-[var(--dashboard-panel-border)] bg-[var(--dashboard-chip-bg)] p-4">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="min-w-0">
                <p className="truncate font-extrabold">{webhook.url}</p>
                <p className="mt-1 text-xs text-sidebar-foreground/45">
                  {webhook.environment} · {webhook.secret_prefix}•••• · {webhook.event_types.join(', ')}
                </p>
              </div>
              <div className="flex gap-2">
                <StatusBadge status={webhook.status} />
                <Button variant="outline" className="rounded-xl" onClick={() => void rotateSecret(webhook.id)} disabled={busy === `webhook-rotate-${webhook.id}`}>
                  Rotate secret
                </Button>
              </div>
            </div>
          </div>
        )) : <EmptyText text="No webhook endpoints yet." />}
      </div>
    </PortalPanel>
  )
}

function AnalyticsPanel({ data }: { data: PortalData }) {
  const summary = data.analytics?.summary
  return (
    <PortalPanel title="Analytics" icon={BarChart3}>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard label="Sandbox INR" value={`₹${Number(summary?.totalSandboxInr ?? 0).toLocaleString('en-IN')}`} />
        <StatCard label="API events" value={String(summary?.apiEvents ?? 0)} />
        <StatCard label="Completed runs" value={String(summary?.completedSandboxRuns ?? 0)} />
        <StatCard label="Success rate" value={`${summary?.successRate ?? 0}%`} />
      </div>
      <div className="rounded-2xl bg-[var(--dashboard-chip-bg)] p-4">
        <p className="mb-3 text-sm font-bold uppercase tracking-[0.14em] text-sidebar-foreground/45">
          Recent audit events
        </p>
        {data.analytics?.audit.length ? data.analytics.audit.map((event) => (
          <div key={event.id} className="flex items-center justify-between border-t border-[var(--dashboard-panel-border)] py-3 text-sm">
            <span className="font-semibold">{event.action}</span>
            <span className="text-sidebar-foreground/45">{new Date(event.created_at).toLocaleString('en-IN')}</span>
          </div>
        )) : <EmptyText text="No audit events yet." />}
      </div>
    </PortalPanel>
  )
}

function TeamPanel({
  members,
  invites,
  busy,
  setBusy,
  setError,
  setNotice,
  reload,
}: {
  members: unknown[]
  invites: unknown[]
  busy: string | null
  setBusy: (value: string | null) => void
  setError: (value: string | null) => void
  setNotice: (value: string | null) => void
  reload: () => Promise<void>
}) {
  const [email, setEmail] = useState('')
  const [role, setRole] = useState('developer')

  const invite = async () => {
    setBusy('team-invite')
    setError(null)
    setNotice(null)
    try {
      await api('/api/developers/team', {
        method: 'POST',
        body: JSON.stringify({ email, role }),
      })
      setEmail('')
      setNotice('Team invite created.')
      await reload()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not create invite.')
    } finally {
      setBusy(null)
    }
  }

  return (
    <PortalPanel title="Team Members" icon={Users}>
      <div className="grid gap-3 rounded-2xl bg-[var(--dashboard-chip-bg)] p-4 sm:grid-cols-[1fr_180px_auto]">
        <Input value={email} onChange={(e) => setEmail(e.target.value)} placeholder="developer@company.com" className="rounded-xl" />
        <select value={role} onChange={(e) => setRole(e.target.value)} className="h-9 rounded-xl border border-[var(--dashboard-panel-border)] bg-[var(--dashboard-panel-bg)] px-3 text-sm">
          {['admin', 'developer', 'viewer'].map((item) => <option key={item}>{item}</option>)}
        </select>
        <Button onClick={() => void invite()} disabled={busy === 'team-invite'} className="rounded-xl bg-sidebar-primary hover:bg-sidebar-primary/90">
          Invite
        </Button>
      </div>
      <div className="grid gap-3 lg:grid-cols-2">
        <EmptyText text={`${members.length} active workspace member(s).`} />
        <EmptyText text={`${invites.length} invite(s) recorded.`} />
      </div>
    </PortalPanel>
  )
}

function SettingsPanel({
  workspace,
  busy,
  setBusy,
  setError,
  setNotice,
  reload,
}: {
  workspace: DeveloperWorkspace | null
  busy: string | null
  setBusy: (value: string | null) => void
  setError: (value: string | null) => void
  setNotice: (value: string | null) => void
  reload: () => Promise<void>
}) {
  const [name, setName] = useState(workspace?.name ?? '')
  const [websiteUrl, setWebsiteUrl] = useState(workspace?.website_url ?? '')
  const [supportEmail, setSupportEmail] = useState(workspace?.support_email ?? '')

  useEffect(() => {
    setName(workspace?.name ?? '')
    setWebsiteUrl(workspace?.website_url ?? '')
    setSupportEmail(workspace?.support_email ?? '')
  }, [workspace])

  const save = async () => {
    setBusy('settings-save')
    setError(null)
    setNotice(null)
    try {
      await api('/api/developers/workspace', {
        method: 'POST',
        body: JSON.stringify({ name, websiteUrl, supportEmail }),
      })
      setNotice('Workspace settings saved.')
      await reload()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save settings.')
    } finally {
      setBusy(null)
    }
  }

  return (
    <PortalPanel title="Settings" icon={Settings}>
      <div className="grid gap-4">
        <div>
          <Label>Workspace name</Label>
          <Input value={name} onChange={(e) => setName(e.target.value)} className="mt-2 rounded-xl" />
        </div>
        <div>
          <Label>Website URL</Label>
          <Input value={websiteUrl} onChange={(e) => setWebsiteUrl(e.target.value)} className="mt-2 rounded-xl" />
        </div>
        <div>
          <Label>Support email</Label>
          <Input value={supportEmail} onChange={(e) => setSupportEmail(e.target.value)} className="mt-2 rounded-xl" />
        </div>
        <Button onClick={() => void save()} disabled={busy === 'settings-save'} className="w-fit rounded-2xl bg-sidebar-primary hover:bg-sidebar-primary/90">
          Save settings
        </Button>
      </div>
    </PortalPanel>
  )
}

function SupportPanel({
  workspace,
  busy,
  setBusy,
  setError,
  setNotice,
  reload,
}: {
  workspace: DeveloperWorkspace | null
  busy: string | null
  setBusy: (value: string | null) => void
  setError: (value: string | null) => void
  setNotice: (value: string | null) => void
  reload: () => Promise<void>
}) {
  const [companyName, setCompanyName] = useState(workspace?.name ?? '')
  const [websiteUrl, setWebsiteUrl] = useState(workspace?.website_url ?? '')
  const [expectedMonthlyVolume, setExpectedMonthlyVolume] = useState('')
  const [complianceContact, setComplianceContact] = useState(workspace?.support_email ?? '')
  const [useCase, setUseCase] = useState('')
  const requestLocked =
    workspace?.approval_status === 'pending' ||
    workspace?.approval_status === 'approved'

  const submit = async () => {
    setBusy('approval-request')
    setError(null)
    setNotice(null)
    try {
      await api('/api/developers/approval-request', {
        method: 'POST',
        body: JSON.stringify({
          companyName,
          websiteUrl,
          expectedMonthlyVolume,
          complianceContact,
          useCase,
        }),
      })
      setNotice('Production access request submitted.')
      await reload()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not submit approval request.')
    } finally {
      setBusy(null)
    }
  }

  return (
    <PortalPanel title="Production Access" icon={BookOpenText}>
      <p className="text-sm text-sidebar-foreground/55">
        Submit production access when your sandbox integration is ready. AMOTCX reviews compliance,
        volume, webhook readiness, and settlement fit before production keys unlock.
      </p>
      {requestLocked && (
        <p className="rounded-2xl bg-[var(--dashboard-chip-bg)] p-4 text-sm font-semibold text-sidebar-foreground/65">
          {workspace?.approval_status === 'approved'
            ? 'Production access is approved for this workspace.'
            : 'Your production access request is under review. You do not need to submit it again.'}
        </p>
      )}
      <div className="grid gap-4">
        <Input value={companyName} onChange={(e) => setCompanyName(e.target.value)} placeholder="Company name" className="rounded-xl" />
        <Input value={websiteUrl} onChange={(e) => setWebsiteUrl(e.target.value)} placeholder="https://company.com" className="rounded-xl" />
        <Input value={expectedMonthlyVolume} onChange={(e) => setExpectedMonthlyVolume(e.target.value)} placeholder="Expected monthly volume" className="rounded-xl" />
        <Input value={complianceContact} onChange={(e) => setComplianceContact(e.target.value)} placeholder="compliance@company.com" className="rounded-xl" />
        <Textarea value={useCase} onChange={(e) => setUseCase(e.target.value)} placeholder="Describe your integration use case." className="min-h-28 rounded-xl" />
        <Button onClick={() => void submit()} disabled={busy === 'approval-request' || requestLocked} className="w-fit rounded-2xl bg-sidebar-primary hover:bg-sidebar-primary/90">
          {workspace?.approval_status === 'pending' ? 'Review pending' : workspace?.approval_status === 'approved' ? 'Production approved' : 'Submit production review'}
        </Button>
      </div>
    </PortalPanel>
  )
}
