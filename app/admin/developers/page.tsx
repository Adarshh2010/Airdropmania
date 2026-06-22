'use client'

import { useCallback, useEffect, useMemo, useState } from 'react'
import {
  Activity,
  CheckCircle2,
  Code2,
  KeyRound,
  Loader2,
  RefreshCw,
  ShieldCheck,
  TerminalSquare,
  XCircle,
} from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import { PageHeader } from '@/components/admin/page-header'
import { Button } from '@/components/ui/button'
import { Textarea } from '@/components/ui/textarea'
import { cn } from '@/lib/utils'
import type { DeveloperWorkspace } from '@/lib/developers'

type ApprovalRequest = {
  id: string
  workspace_id: string
  company_name: string
  website_url: string | null
  expected_monthly_volume: string | null
  use_case: string
  compliance_contact: string
  status: 'pending' | 'approved' | 'rejected'
  admin_notes: string | null
  created_at: string
}

type DeveloperAdminData = {
  workspaces: DeveloperWorkspace[]
  approvalRequests: ApprovalRequest[]
  apiKeys: {
    id: string
    workspace_id: string
    environment: string
    status: string
  }[]
  sandboxRuns: {
    id: string
    workspace_id: string
    status: string
    amount: number
    inr_amount: number
    asset: string
  }[]
  auditLogs: {
    id: string
    workspace_id: string
    action: string
    created_at: string
  }[]
}

async function fetchDeveloperAdminData() {
  const response = await fetch('/api/admin/developers')
  const data = await response.json().catch(() => ({}))
  if (!response.ok) throw new Error(data?.error ?? 'Could not load developer admin data.')
  return data as DeveloperAdminData
}

function Badge({ status }: { status: string }) {
  const good = status === 'approved' || status === 'active' || status === 'completed'
  const bad = status === 'rejected' || status === 'revoked' || status === 'failed'
  return (
    <span
      className={cn(
        'inline-flex rounded-full px-2.5 py-1 text-[11px] font-semibold uppercase tracking-[0.1em] ring-1',
        good
          ? 'bg-emerald-50 text-emerald-700 ring-emerald-200'
          : bad
            ? 'bg-rose-50 text-rose-700 ring-rose-200'
            : 'bg-amber-50 text-amber-700 ring-amber-200',
      )}
    >
      {status.replaceAll('_', ' ')}
    </span>
  )
}

export default function AdminDevelopersPage() {
  const [data, setData] = useState<DeveloperAdminData | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState<string | null>(null)
  const [notes, setNotes] = useState<Record<string, string>>({})

  const load = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      setData(await fetchDeveloperAdminData())
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not load developer admin data.')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    void load()
  }, [load])

  const stats = useMemo(() => {
    const workspaces = data?.workspaces ?? []
    const requests = data?.approvalRequests ?? []
    return {
      workspaces: workspaces.length,
      pending: requests.filter((request) => request.status === 'pending').length,
      approved: workspaces.filter((workspace) => workspace.approval_status === 'approved').length,
      sandboxRuns: data?.sandboxRuns.length ?? 0,
    }
  }, [data])
  const statCards: { label: string; value: number; icon: LucideIcon }[] = [
    { label: 'Workspaces', value: stats.workspaces, icon: Code2 },
    { label: 'Pending review', value: stats.pending, icon: ShieldCheck },
    { label: 'Approved', value: stats.approved, icon: CheckCircle2 },
    { label: 'Sandbox runs', value: stats.sandboxRuns, icon: TerminalSquare },
  ]

  const review = async (requestId: string, decision: 'approved' | 'rejected') => {
    setBusy(`${decision}-${requestId}`)
    setError(null)
    try {
      const response = await fetch(`/api/admin/developers/${requestId}/review`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ decision, notes: notes[requestId] ?? '' }),
      })
      const body = await response.json().catch(() => ({}))
      if (!response.ok) throw new Error(body?.error ?? 'Could not review request.')
      await load()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not review request.')
    } finally {
      setBusy(null)
    }
  }

  return (
    <>
      <PageHeader
        title="Developers"
        description="Review developer workspaces, sandbox usage, API key metadata, and production access requests."
        action={
          <Button variant="outline" onClick={() => void load()} disabled={loading} className="rounded-xl">
            <RefreshCw className={cn('h-4 w-4', loading && 'animate-spin')} />
            Refresh
          </Button>
        }
      />

      {error && (
        <p className="mb-4 rounded-xl bg-rose-50 px-4 py-3 text-sm font-semibold text-rose-800 ring-1 ring-rose-100">
          {error}
        </p>
      )}

      <div className="mb-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {statCards.map(({ label, value, icon: Icon }) => (
          <div key={label} className="rounded-2xl border border-sidebar-border/80 bg-white p-5 shadow-sm">
            <Icon className="h-5 w-5 text-sidebar-primary" />
            <p className="mt-4 text-2xl font-bold text-sidebar-foreground">{value}</p>
            <p className="text-sm font-medium text-sidebar-foreground/55">{label}</p>
          </div>
        ))}
      </div>

      {loading ? (
        <div className="flex min-h-[40vh] items-center justify-center rounded-2xl border border-sidebar-border bg-white">
          <Loader2 className="h-6 w-6 animate-spin text-sidebar-primary" />
        </div>
      ) : (
        <div className="grid gap-6 xl:grid-cols-[1fr_0.85fr]">
          <section className="rounded-2xl border border-sidebar-border/80 bg-white p-5 shadow-sm">
            <h2 className="flex items-center gap-2 font-bold text-sidebar-foreground">
              <ShieldCheck className="h-5 w-5 text-sidebar-primary" />
              Production access requests
            </h2>
            <div className="mt-4 space-y-4">
              {data?.approvalRequests.length ? (
                data.approvalRequests.map((request) => (
                  <div key={request.id} className="rounded-2xl border border-sidebar-border/80 bg-[#f7faf7] p-4">
                    <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                      <div>
                        <p className="font-bold text-sidebar-foreground">{request.company_name}</p>
                        <p className="mt-1 text-sm text-sidebar-foreground/55">
                          {request.compliance_contact} · {request.expected_monthly_volume || 'Volume not stated'}
                        </p>
                        <p className="mt-3 text-sm leading-6 text-sidebar-foreground/70">{request.use_case}</p>
                      </div>
                      <Badge status={request.status} />
                    </div>
                    {request.status === 'pending' && (
                      <div className="mt-4 space-y-3">
                        <Textarea
                          value={notes[request.id] ?? ''}
                          onChange={(event) => setNotes((current) => ({ ...current, [request.id]: event.target.value }))}
                          placeholder="Admin notes for this review"
                          className="min-h-20 rounded-xl bg-white"
                        />
                        <div className="flex flex-col gap-2 sm:flex-row">
                          <Button
                            onClick={() => void review(request.id, 'approved')}
                            disabled={busy === `approved-${request.id}`}
                            className="rounded-xl bg-sidebar-primary hover:bg-sidebar-primary/90"
                          >
                            <CheckCircle2 className="h-4 w-4" />
                            Approve production
                          </Button>
                          <Button
                            variant="outline"
                            onClick={() => void review(request.id, 'rejected')}
                            disabled={busy === `rejected-${request.id}`}
                            className="rounded-xl border-rose-200 text-rose-700 hover:bg-rose-50"
                          >
                            <XCircle className="h-4 w-4" />
                            Reject
                          </Button>
                        </div>
                      </div>
                    )}
                  </div>
                ))
              ) : (
                <p className="rounded-2xl bg-sidebar-accent p-5 text-sm text-sidebar-foreground/55">
                  No developer approval requests yet.
                </p>
              )}
            </div>
          </section>

          <div className="space-y-6">
            <section className="rounded-2xl border border-sidebar-border/80 bg-white p-5 shadow-sm">
              <h2 className="flex items-center gap-2 font-bold text-sidebar-foreground">
                <KeyRound className="h-5 w-5 text-sidebar-primary" />
                API key metadata
              </h2>
              <div className="mt-4 space-y-3">
                {data?.apiKeys.length ? data.apiKeys.slice(0, 12).map((key) => (
                  <div key={key.id} className="flex items-center justify-between rounded-xl bg-sidebar-accent/60 px-3 py-2">
                    <span className="text-sm font-semibold text-sidebar-foreground">
                      {key.environment}
                    </span>
                    <Badge status={key.status} />
                  </div>
                )) : (
                  <p className="text-sm text-sidebar-foreground/55">No API keys yet.</p>
                )}
              </div>
            </section>

            <section className="rounded-2xl border border-sidebar-border/80 bg-white p-5 shadow-sm">
              <h2 className="flex items-center gap-2 font-bold text-sidebar-foreground">
                <Activity className="h-5 w-5 text-sidebar-primary" />
                Recent audit
              </h2>
              <div className="mt-4 space-y-3">
                {data?.auditLogs.length ? data.auditLogs.slice(0, 10).map((log) => (
                  <div key={log.id} className="rounded-xl bg-sidebar-accent/60 px-3 py-2">
                    <p className="text-sm font-semibold text-sidebar-foreground">{log.action}</p>
                    <p className="text-xs text-sidebar-foreground/45">
                      {new Date(log.created_at).toLocaleString('en-IN')}
                    </p>
                  </div>
                )) : (
                  <p className="text-sm text-sidebar-foreground/55">No developer audit events yet.</p>
                )}
              </div>
            </section>
          </div>
        </div>
      )}
    </>
  )
}
