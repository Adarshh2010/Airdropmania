'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import {
  Users,
  FileStack,
  Clock,
  IndianRupee,
  TrendingUp,
  ArrowRight,
  DollarSign,
  RefreshCw,
  Check,
  Activity,
} from 'lucide-react'
import { PageHeader } from '@/components/admin/page-header'
import { StatCard } from '@/components/admin/stat-card'
import { fetchAdminStats, type AdminStats } from '@/lib/db/admin'
import { formatInrCompact } from '@/lib/db/format'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { useRate } from '@/components/rate-provider'

export default function AdminDashboardPage() {
  const [stats, setStats] = useState<AdminStats | null>(null)
  const [loading, setLoading] = useState(true)
  const {
    rate,
    mode,
    customRate,
    baseUsdInr,
    spread,
    loading: rateLoading,
    saving,
    saveRateMode,
  } = useRate()
  const [rateMode, setRateMode] = useState(mode)
  const [rateInput, setRateInput] = useState(customRate.toFixed(2))
  const [rateSaveStatus, setRateSaveStatus] = useState<'idle' | 'saved' | 'error'>('idle')

  useEffect(() => {
    fetchAdminStats()
      .then(setStats)
      .catch(() => setStats(null))
      .finally(() => setLoading(false))
  }, [])

  useEffect(() => {
    if (saving) return
    setRateMode(mode)
    setRateInput(customRate.toFixed(2))
  }, [customRate, mode, saving])

  const handleRateSave = async () => {
    setRateSaveStatus('idle')
    try {
      await saveRateMode({
        mode: rateMode,
        customRate: Number.parseFloat(rateInput),
      })
      setRateSaveStatus('saved')
      window.setTimeout(() => setRateSaveStatus('idle'), 2500)
    } catch {
      setRateSaveStatus('error')
      window.setTimeout(() => setRateSaveStatus('idle'), 3000)
    }
  }

  const volume = stats ? formatInrCompact(stats.completedVolume) : '—'
  const today = stats ? formatInrCompact(stats.todayVolume) : '—'
  const average = stats ? formatInrCompact(stats.averageOrderSize) : '—'

  return (
    <>
      <PageHeader
        title="Dashboard"
        description="Live operations overview for your OTC desk. Optimized for fast review on desktop."
        action={
          <Button
            asChild
            className="rounded-xl bg-sidebar-primary hover:bg-sidebar-primary/90"
          >
            <Link href="/admin/pending">
              Review pending
              <ArrowRight className="ml-2 h-4 w-4" />
            </Link>
          </Button>
        }
      />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
        <StatCard
          label="Total users"
          value={loading ? '…' : String(stats?.totalUsers ?? 0)}
          icon={Users}
        />
        <StatCard
          label="Total orders"
          value={loading ? '…' : String(stats?.totalOrders ?? 0)}
          icon={FileStack}
        />
        <StatCard
          label="Pending orders"
          value={loading ? '…' : String(stats?.pendingOrders ?? 0)}
          icon={Clock}
          accent="amber"
        />
        <StatCard
          label="Completed volume"
          value={loading ? '…' : volume}
          icon={IndianRupee}
          accent="emerald"
        />
        <StatCard
          label="Today volume"
          value={loading ? '…' : today}
          hint="Completed orders today"
          icon={TrendingUp}
          accent="primary"
        />
        <StatCard
          label="Active users"
          value={loading ? '…' : String(stats?.activeUsers ?? 0)}
          hint="Completed order in 15 days"
          icon={Activity}
          accent="emerald"
        />
        <StatCard
          label="Completed orders"
          value={loading ? '…' : String(stats?.totalCompletedOrders ?? 0)}
          icon={Check}
          accent="emerald"
        />
        <StatCard
          label="Average order"
          value={loading ? '…' : average}
          icon={IndianRupee}
          accent="primary"
        />
      </div>

      <div className="mt-6 rounded-2xl border border-sidebar-border/80 bg-white p-5 shadow-sm">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <p className="flex items-center gap-2 font-semibold text-sidebar-foreground">
              <DollarSign className="h-4 w-4 text-sidebar-primary" />
              Rate Settings
            </p>
            <p className="mt-1 text-sm text-sidebar-foreground/55">
              {rateLoading
                ? 'Fetching live market rate…'
                : `Current rate ₹${rate.toFixed(2)} · Live USD/INR ${baseUsdInr.toFixed(2)} + ₹${spread.toFixed(2)}`}
            </p>
          </div>
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
            <div className="grid grid-cols-2 gap-2">
              {(['default', 'custom'] as const).map((item) => (
                <button
                  key={item}
                  type="button"
                  onClick={() => setRateMode(item)}
                  className={`rounded-xl border px-4 py-2 text-sm font-semibold transition-all active:scale-[0.985] ${
                    rateMode === item
                      ? 'border-sidebar-primary bg-sidebar-primary/10 text-sidebar-primary'
                      : 'border-sidebar-border text-sidebar-foreground/65 hover:bg-sidebar-accent'
                  }`}
                >
                  {item === 'default' ? 'AUTO' : 'CUSTOM'}
                </button>
              ))}
            </div>
            <Input
              type="number"
              value={rateMode === 'custom' ? rateInput : rate.toFixed(2)}
              onChange={(event) => setRateInput(event.target.value)}
              disabled={rateMode === 'default' || rateLoading}
              step="0.01"
              className="h-10 w-full rounded-xl border-sidebar-border bg-sidebar-accent text-sidebar-foreground sm:w-28"
            />
            <Button
              onClick={() => void handleRateSave()}
              disabled={saving || rateLoading}
              className="h-10 rounded-xl bg-sidebar-primary hover:bg-sidebar-primary/90"
            >
              {saving ? (
                <RefreshCw className="h-4 w-4 animate-spin" />
              ) : rateSaveStatus === 'saved' ? (
                <span className="inline-flex items-center gap-1.5">
                  <Check className="h-4 w-4" />
                  Saved
                </span>
              ) : (
                'Save'
              )}
            </Button>
            {rateSaveStatus === 'error' && (
              <span className="text-xs font-medium text-red-600">
                Save failed
              </span>
            )}
          </div>
        </div>
      </div>

      <div className="mt-6 grid gap-4 lg:grid-cols-3">
        {[
          {
            href: '/admin/pending',
            title: 'Pending queue',
            desc: 'Verify USDT, release INR, complete or reject.',
          },
          {
            href: '/admin/completed',
            title: 'Completed',
            desc: 'Settled orders archive.',
          },
          {
            href: '/admin/users',
            title: 'Users',
            desc: 'Registered profiles and roles.',
          },
          {
            href: '/admin/referrals',
            title: 'Referrals',
            desc: 'Review reward claims and payout status.',
          },
        ].map((card) => (
          <Link
            key={card.href}
            href={card.href}
            className="group rounded-2xl border border-sidebar-border/80 bg-white p-5 shadow-sm transition-all hover:border-sidebar-primary/30 hover:shadow-md"
          >
            <p className="font-semibold text-sidebar-foreground group-hover:text-sidebar-primary">
              {card.title}
            </p>
            <p className="mt-1 text-sm text-sidebar-foreground/55">{card.desc}</p>
            <span className="mt-4 inline-flex items-center text-xs font-semibold text-sidebar-primary">
              Open
              <ArrowRight className="ml-1 h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
            </span>
          </Link>
        ))}
      </div>

      <div className="mt-6 rounded-2xl border border-sidebar-border/80 bg-white p-5 shadow-sm">
        <p className="font-semibold text-sidebar-foreground">
          Top users by volume
        </p>
        <div className="mt-4 space-y-3">
          {loading ? (
            <p className="text-sm text-sidebar-foreground/55">Loading…</p>
          ) : stats?.topUsers.length ? (
            stats.topUsers.map((user) => (
              <div
                key={user.id}
                className="flex min-w-0 items-center justify-between gap-3 rounded-xl bg-sidebar-accent/60 px-3 py-2"
              >
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold text-sidebar-foreground">
                    {user.name}
                  </p>
                  <p className="truncate text-xs text-sidebar-foreground/50">
                    {user.email}
                  </p>
                </div>
                <div className="shrink-0 text-right">
                  <p className="text-sm font-semibold text-sidebar-primary">
                    {formatInrCompact(user.volume)}
                  </p>
                  <p className="text-xs text-sidebar-foreground/45">
                    {user.orders} orders
                  </p>
                </div>
              </div>
            ))
          ) : (
            <p className="text-sm text-sidebar-foreground/55">
              No completed orders yet.
            </p>
          )}
        </div>
      </div>
    </>
  )
}
