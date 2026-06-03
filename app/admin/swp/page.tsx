'use client'

import { useCallback, useEffect, useMemo, useState } from 'react'
import { AlertTriangle, CalendarClock, Loader2, RefreshCw, Repeat2 } from 'lucide-react'
import { PageHeader } from '@/components/admin/page-header'
import { Button } from '@/components/ui/button'
import { formatInr } from '@/lib/db/format'
import {
  describePaymentMethod,
  fetchAdminSwpData,
  formatSwpDate,
  swpStatusLabel,
  type AdminSwpLog,
  type AdminSwpPlan,
} from '@/lib/db/swp'
import { cn } from '@/lib/utils'

function statusClass(status: string) {
  if (status === 'active' || status === 'completed') {
    return 'bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200'
  }
  if (status === 'paused' || status === 'processing' || status === 'scheduled') {
    return 'bg-amber-50 text-amber-700 ring-1 ring-amber-200'
  }
  return 'bg-rose-50 text-rose-700 ring-1 ring-rose-200'
}

export default function AdminSwpPage() {
  const [plans, setPlans] = useState<AdminSwpPlan[]>([])
  const [logs, setLogs] = useState<AdminSwpLog[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const load = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const data = await fetchAdminSwpData()
      setPlans(data.plans)
      setLogs(data.logs)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load SWP.')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    load()
  }, [load])

  const stats = useMemo(() => {
    const active = plans.filter((plan) => plan.status === 'active').length
    const paused = plans.filter((plan) => plan.status === 'paused').length
    const failed = logs.filter((log) => log.status === 'failed').length
    return { active, paused, failed }
  }, [plans, logs])

  return (
    <>
      <PageHeader
        title="Smart Withdrawal Plans"
        description="Recurring wallet withdrawal plans and execution history."
        action={
          <Button
            variant="outline"
            onClick={load}
            disabled={loading}
            className="h-10 gap-2 rounded-xl border-sidebar-border bg-white"
          >
            <RefreshCw className={cn('h-4 w-4', loading && 'animate-spin')} />
            Refresh
          </Button>
        }
      />

      {error && (
        <p className="mb-4 rounded-xl bg-rose-50 px-4 py-3 text-sm text-rose-800 ring-1 ring-rose-100">
          {error}
        </p>
      )}

      <div className="mb-5 grid gap-3 sm:grid-cols-3">
        <StatCard icon={<Repeat2 className="h-4 w-4" />} label="Active Plans" value={String(stats.active)} />
        <StatCard icon={<CalendarClock className="h-4 w-4" />} label="Paused" value={String(stats.paused)} />
        <StatCard icon={<AlertTriangle className="h-4 w-4" />} label="Failures" value={String(stats.failed)} />
      </div>

      <section className="mb-6 overflow-hidden rounded-2xl border border-sidebar-border/80 bg-white shadow-sm">
        <div className="border-b border-sidebar-border/80 px-4 py-3">
          <h2 className="font-semibold text-sidebar-foreground">Plans</h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[860px] text-left text-sm">
            <thead>
              <tr className="border-b border-sidebar-border/80 bg-[#f7faf7] text-[11px] font-semibold uppercase tracking-[0.1em] text-sidebar-foreground/45">
                <th className="px-4 py-3">User</th>
                <th className="px-4 py-3">Amount</th>
                <th className="px-4 py-3">Next Execution</th>
                <th className="px-4 py-3">Destination</th>
                <th className="px-4 py-3">Status</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={5} className="px-4 py-16 text-center">
                    <Loader2 className="mx-auto h-6 w-6 animate-spin text-sidebar-primary" />
                  </td>
                </tr>
              ) : plans.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-4 py-12 text-center text-sidebar-foreground/50">
                    No SWP plans yet
                  </td>
                </tr>
              ) : (
                plans.map((plan) => (
                  <tr key={plan.id} className="border-b border-sidebar-border/50 hover:bg-[#f9fbf9]">
                    <td className="px-4 py-3">
                      <p className="font-medium text-sidebar-foreground">
                        {plan.profile?.full_name || '—'}
                      </p>
                      <p className="text-xs text-sidebar-foreground/50">
                        {plan.profile?.email || plan.user_id}
                      </p>
                    </td>
                    <td className="px-4 py-3 font-semibold text-sidebar-foreground">
                      {formatInr(plan.amount)}
                    </td>
                    <td className="px-4 py-3 text-sidebar-foreground/70">
                      {formatSwpDate(plan.next_execution_date)}
                    </td>
                    <td className="px-4 py-3 text-sidebar-foreground/70">
                      {describePaymentMethod(plan.paymentMethod)}
                    </td>
                    <td className="px-4 py-3">
                      <span className={cn('rounded-full px-2.5 py-1 text-[11px] font-semibold', statusClass(plan.status))}>
                        {swpStatusLabel(plan.status)}
                      </span>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>

      <section className="overflow-hidden rounded-2xl border border-sidebar-border/80 bg-white shadow-sm">
        <div className="border-b border-sidebar-border/80 px-4 py-3">
          <h2 className="font-semibold text-sidebar-foreground">Execution History</h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[860px] text-left text-sm">
            <thead>
              <tr className="border-b border-sidebar-border/80 bg-[#f7faf7] text-[11px] font-semibold uppercase tracking-[0.1em] text-sidebar-foreground/45">
                <th className="px-4 py-3">User</th>
                <th className="px-4 py-3">Scheduled</th>
                <th className="px-4 py-3">Amount</th>
                <th className="px-4 py-3">Reference</th>
                <th className="px-4 py-3">Status</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={5} className="px-4 py-16 text-center">
                    <Loader2 className="mx-auto h-6 w-6 animate-spin text-sidebar-primary" />
                  </td>
                </tr>
              ) : logs.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-4 py-12 text-center text-sidebar-foreground/50">
                    No executions yet
                  </td>
                </tr>
              ) : (
                logs.map((log) => (
                  <tr key={log.id} className="border-b border-sidebar-border/50 hover:bg-[#f9fbf9]">
                    <td className="px-4 py-3">
                      <p className="font-medium text-sidebar-foreground">
                        {log.profile?.full_name || '—'}
                      </p>
                      <p className="text-xs text-sidebar-foreground/50">
                        {log.profile?.email || log.user_id}
                      </p>
                    </td>
                    <td className="px-4 py-3 text-sidebar-foreground/70">
                      {formatSwpDate(log.scheduled_for)}
                    </td>
                    <td className="px-4 py-3 font-semibold text-sidebar-foreground">
                      {formatInr(log.amount)}
                    </td>
                    <td className="px-4 py-3 text-sidebar-foreground/70">
                      {log.order_id ? log.order_id.slice(0, 8).toUpperCase() : log.failure_reason || '—'}
                    </td>
                    <td className="px-4 py-3">
                      <span className={cn('rounded-full px-2.5 py-1 text-[11px] font-semibold', statusClass(log.status))}>
                        {swpStatusLabel(log.status)}
                      </span>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>
    </>
  )
}

function StatCard({
  icon,
  label,
  value,
}: {
  icon: React.ReactNode
  label: string
  value: string
}) {
  return (
    <div className="rounded-2xl border border-sidebar-border/80 bg-white p-4 shadow-sm">
      <div className="mb-3 flex h-9 w-9 items-center justify-center rounded-xl bg-sidebar-primary/10 text-sidebar-primary">
        {icon}
      </div>
      <p className="text-2xl font-semibold tracking-tight text-sidebar-foreground">{value}</p>
      <p className="text-sm text-sidebar-foreground/55">{label}</p>
    </div>
  )
}
