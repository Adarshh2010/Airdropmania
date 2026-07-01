'use client'

/* eslint-disable @next/next/no-img-element */

import { useCallback, useEffect, useMemo, useState } from 'react'
import {
  Copy,
  Check,
  ExternalLink,
  Eye,
  ImageIcon,
  Loader2,
  RefreshCw,
  Repeat2,
  Search,
} from 'lucide-react'
import { Input } from '@/components/ui/input'
import { Button } from '@/components/ui/button'
import {
  fetchAdminOrders,
  mapAdminOrder,
  PENDING_STATUSES,
  updateAdminOrderStatus,
  type AdminOrderView,
} from '@/lib/db/admin'
import type { OrderStatus } from '@/lib/db/types'
import { formatInr, formatUsdt, networkLabel, paymentLabel } from '@/lib/db/format'
import { StatusBadge } from '@/components/admin/status-badge'
import { OrderDetailsDialog } from '@/components/admin/order-details-dialog'
import { cn } from '@/lib/utils'

type ActionKey = 'usdt_received' | 'inr_sent' | 'completed' | 'rejected'

const actions: { key: ActionKey; label: string; className: string }[] = [
  {
    key: 'usdt_received',
    label: 'USDT Received',
    className:
      'border-sky-200 bg-sky-50 text-sky-800 hover:bg-sky-100 hover:border-sky-300',
  },
  {
    key: 'inr_sent',
    label: 'INR Sent',
    className:
      'border-violet-200 bg-violet-50 text-violet-800 hover:bg-violet-100 hover:border-violet-300',
  },
  {
    key: 'completed',
    label: 'Complete',
    className:
      'border-emerald-200 bg-emerald-50 text-emerald-800 hover:bg-emerald-100 hover:border-emerald-300',
  },
  {
    key: 'rejected',
    label: 'Reject',
    className:
      'border-rose-200 bg-rose-50 text-rose-800 hover:bg-rose-100 hover:border-rose-300',
  },
]

function SwpOrderBadge() {
  return (
    <span className="inline-flex items-center gap-1 rounded-full border border-sky-200 bg-sky-50 px-2 py-0.5 text-[10px] font-bold uppercase tracking-[0.12em] text-sky-800 dark:border-sky-400/20 dark:bg-sky-400/10 dark:text-sky-200">
      <Repeat2 className="h-3 w-3" />
      SWP
    </span>
  )
}

function orderIsSwpSearchMatch(order: AdminOrderView, query: string) {
  return (
    order.isSwpOrder &&
    ('swp smart withdrawal plan'.includes(query) ||
      (order.swpPlanId ?? '').toLowerCase().includes(query))
  )
}

function paymentDetailLines(order: AdminOrderView) {
  const snapshot = order.paymentSnapshot

  if (!snapshot) {
    return {
      method: paymentLabel(order.paymentMode),
      lines: ['No saved payout snapshot'],
      qrUrl: null,
      missing: true,
    }
  }

  if (snapshot.method === 'upi') {
    return {
      method: 'UPI',
      lines: [
        snapshot.upi ? `UPI: ${snapshot.upi}` : 'UPI: —',
        snapshot.account_holder ? `Name: ${snapshot.account_holder}` : null,
        snapshot.upi_qr_url ? 'QR: available' : 'QR: —',
      ].filter(Boolean) as string[],
      qrUrl: snapshot.upi_qr_url ?? null,
      missing: false,
    }
  }

  if (snapshot.method === 'cdm') {
    return {
      method: 'CDM Cash Deposit',
      lines: [
        snapshot.bank_name ? `Bank: ${snapshot.bank_name}` : 'Bank: —',
        snapshot.account_holder ? `Name: ${snapshot.account_holder}` : 'Name: —',
        snapshot.account_number ? `A/C: ${snapshot.account_number}` : 'A/C: —',
      ],
      qrUrl: null,
      missing: false,
    }
  }

  return {
    method: 'Bank Transfer',
    lines: [
      snapshot.bank_name ? `Bank: ${snapshot.bank_name}` : 'Bank: —',
      snapshot.account_holder ? `Name: ${snapshot.account_holder}` : 'Name: —',
      snapshot.account_number ? `A/C: ${snapshot.account_number}` : 'A/C: —',
      snapshot.ifsc ? `IFSC: ${snapshot.ifsc}` : 'IFSC: —',
    ],
    qrUrl: null,
    missing: false,
  }
}

export function PendingOrdersWorkbench() {
  const [orders, setOrders] = useState<AdminOrderView[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [search, setSearch] = useState('')
  const [busyId, setBusyId] = useState<string | null>(null)
  const [copiedId, setCopiedId] = useState<string | null>(null)
  const [selectedOrder, setSelectedOrder] = useState<AdminOrderView | null>(null)

  const load = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const rows = await fetchAdminOrders({ statuses: PENDING_STATUSES })
      setOrders(rows.map(mapAdminOrder))
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Failed to load pending orders.',
      )
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    load()
  }, [load])

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase()
    if (!q) return orders
    return orders.filter(
      (o) =>
        o.displayId.toLowerCase().includes(q) ||
        o.email.toLowerCase().includes(q) ||
        o.userName.toLowerCase().includes(q) ||
        o.txHash.toLowerCase().includes(q) ||
        (orderIsSwpSearchMatch(o, q)),
    )
  }, [orders, search])

  const runAction = async (orderId: string, status: OrderStatus) => {
    setBusyId(orderId)
    setError(null)
    const previous = orders

    setOrders((list) =>
      list.filter((o) => o.rawId !== orderId),
    )

    try {
      await updateAdminOrderStatus(orderId, status)
      if (status === 'completed') {
        void fetch('/api/notifications/email', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            type: 'withdrawal_completed',
            orderId,
          }),
        }).catch(() => null)
        void fetch('/api/notifications/telegram', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            type: 'completed_transaction',
            orderId,
            status: 'Completed',
          }),
        })
      }
    } catch (err) {
      setOrders(previous)
      setError(
        err instanceof Error ? err.message : 'Update failed. Try again.',
      )
    } finally {
      setBusyId(null)
    }
  }

  const copyHash = async (id: string, hash: string) => {
    if (!hash) return
    await navigator.clipboard.writeText(hash)
    setCopiedId(id)
    window.setTimeout(() => setCopiedId(null), 1600)
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <div className="relative flex-1 max-w-md">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-sidebar-foreground/40" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search order ID, email, hash…"
            className="h-10 rounded-xl border-sidebar-border/80 bg-white pl-10"
          />
        </div>
        <Button
          variant="outline"
          onClick={load}
          disabled={loading}
          className="h-10 gap-2 rounded-xl border-sidebar-border bg-white"
        >
          <RefreshCw className={cn('h-4 w-4', loading && 'animate-spin')} />
          Refresh
        </Button>
      </div>

      {error && (
        <p className="rounded-xl bg-rose-50 px-4 py-3 text-sm text-rose-800 ring-1 ring-rose-100">
          {error}
        </p>
      )}

      <div className="overflow-hidden rounded-2xl border border-sidebar-border/80 bg-white shadow-sm">
        <div className="hidden overflow-x-auto lg:block">
          <table className="w-full min-w-[1260px] text-left text-sm">
            <thead>
              <tr className="border-b border-sidebar-border/80 bg-[#f7faf7] text-[11px] font-semibold uppercase tracking-[0.1em] text-sidebar-foreground/45">
                <th className="px-4 py-3">Order</th>
                <th className="px-4 py-3">User</th>
                <th className="px-4 py-3">Network</th>
                <th className="px-4 py-3">USDT</th>
                <th className="px-4 py-3">INR</th>
                <th className="min-w-[260px] px-4 py-3">Payout</th>
                <th className="px-4 py-3">TX hash</th>
                <th className="px-4 py-3">Proof</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 min-w-[280px]">Actions</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={10} className="px-4 py-16 text-center">
                    <Loader2 className="mx-auto h-6 w-6 animate-spin text-sidebar-primary" />
                  </td>
                </tr>
              ) : filtered.length === 0 ? (
                <tr>
                  <td
                    colSpan={10}
                    className="px-4 py-16 text-center text-sidebar-foreground/50"
                  >
                    No pending orders
                  </td>
                </tr>
              ) : (
                filtered.map((order) => (
                  <tr
                    key={order.rawId}
                    className="border-b border-sidebar-border/50 transition-colors hover:bg-[#f9fbf9]"
                  >
                    <td className="px-4 py-3 align-top">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="font-medium text-sidebar-foreground">
                          {order.displayId}
                        </p>
                        {order.isSwpOrder && <SwpOrderBadge />}
                      </div>
                      <p className="mt-0.5 text-xs text-sidebar-foreground/45">
                        {order.createdAtLabel}
                      </p>
                    </td>
                    <td className="px-4 py-3 align-top">
                      <p className="font-medium text-sidebar-foreground">
                        {order.userName}
                      </p>
                      <p className="text-xs text-sidebar-foreground/55">
                        {order.email}
                      </p>
                    </td>
                    <td className="px-4 py-3 align-top">
                      <span className="rounded-md bg-sidebar-accent px-2 py-1 text-xs font-medium">
                        {networkLabel(order.network)}
                      </span>
                    </td>
                    <td className="px-4 py-3 align-top font-medium">
                      {formatUsdt(order.usdtAmount)}
                    </td>
                    <td className="px-4 py-3 align-top font-medium text-sidebar-primary">
                      {formatInr(order.inrAmount)}
                    </td>
                    <td className="min-w-[260px] px-4 py-3 align-top text-xs">
                      {(() => {
                        const payment = paymentDetailLines(order)
                        return (
                          <div className="min-w-[230px] max-w-[280px] rounded-xl border border-sidebar-border/70 bg-[#f8fbf8] p-2.5 dark:border-emerald-400/15 dark:bg-black/25">
                            <p className="font-semibold text-sidebar-foreground">
                              {payment.method}
                            </p>
                            <div className="mt-1 space-y-0.5">
                              {payment.lines.map((line) => (
                                <p
                                  key={line}
                                  className={cn(
                                    'break-words text-[11px] leading-4 text-sidebar-foreground/70 dark:text-sidebar-foreground/75',
                                    payment.missing && 'text-rose-700 dark:text-rose-300',
                                  )}
                                >
                                  {line}
                                </p>
                              ))}
                            </div>
                            {payment.qrUrl && (
                              <div className="mt-2 overflow-hidden rounded-lg border border-sidebar-border bg-white p-1">
                                {/* eslint-disable-next-line @next/next/no-img-element */}
                                <img
                                  src={payment.qrUrl}
                                  alt="UPI QR"
                                  className="h-24 w-24 object-contain"
                                />
                              </div>
                            )}
                          </div>
                        )
                      })()}
                    </td>
                    <td className="px-4 py-3 align-top max-w-[140px]">
                      <div className="flex items-center gap-1">
                        <code className="truncate text-[11px] text-sidebar-foreground/70">
                          {order.txHash || '—'}
                        </code>
                        {order.txHash && (
                          <button
                            type="button"
                            onClick={() => copyHash(order.rawId, order.txHash)}
                            className="shrink-0 rounded p-1 text-sidebar-foreground/40 hover:bg-sidebar-accent hover:text-sidebar-foreground"
                          >
                            {copiedId === order.rawId ? (
                              <Check className="h-3.5 w-3.5 text-emerald-600" />
                            ) : (
                              <Copy className="h-3.5 w-3.5" />
                            )}
                          </button>
                        )}
                      </div>
                    </td>
                    <td className="px-4 py-3 align-top">
                      {order.screenshotUrl ? (
                        <a
                          href={order.screenshotUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 rounded-lg border border-sidebar-border px-2 py-1 text-xs font-medium text-sidebar-primary hover:bg-sidebar-primary/5"
                        >
                          <ImageIcon className="h-3.5 w-3.5" />
                          View
                          <ExternalLink className="h-3 w-3 opacity-50" />
                        </a>
                      ) : (
                        <span className="text-xs text-sidebar-foreground/40">
                          None
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3 align-top">
                      <StatusBadge status={order.status} />
                    </td>
                    <td className="px-4 py-3 align-top">
                      <div className="flex flex-wrap gap-1.5">
                        {actions.map((action) => (
                          <button
                            key={action.key}
                            type="button"
                            disabled={busyId === order.rawId}
                            onClick={() => runAction(order.rawId, action.key)}
                            className={cn(
                              'rounded-lg border px-2 py-1 text-[11px] font-semibold transition-colors disabled:opacity-50',
                              action.className,
                            )}
                          >
                            {busyId === order.rawId ? (
                              <span className="inline-flex items-center gap-1">
                                <Loader2 className="h-3 w-3 animate-spin" />
                                …
                              </span>
                            ) : (
                              action.label
                            )}
                          </button>
                        ))}
                        <button
                          type="button"
                          onClick={() => setSelectedOrder(order)}
                          className="rounded-lg border border-sidebar-border bg-white px-2 py-1 text-[11px] font-semibold text-sidebar-primary transition-colors hover:bg-sidebar-primary/5"
                        >
                          Payment Details
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Mobile / tablet cards */}
        <div className="divide-y divide-sidebar-border/60 lg:hidden">
          {loading ? (
            <div className="flex justify-center py-16">
              <Loader2 className="h-6 w-6 animate-spin text-sidebar-primary" />
            </div>
          ) : filtered.length === 0 ? (
            <p className="py-16 text-center text-sm text-sidebar-foreground/50">
              No pending orders
            </p>
          ) : (
            filtered.map((order) => (
              <article key={order.rawId} className="space-y-3 p-4">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="font-medium">{order.displayId}</p>
                    <p className="text-xs text-sidebar-foreground/50">
                      {order.userName} · {order.email}
                    </p>
                  </div>
                  <div className="flex shrink-0 flex-col items-end gap-1.5">
                    <StatusBadge status={order.status} />
                    {order.isSwpOrder && <SwpOrderBadge />}
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-2 text-sm">
                  <div>
                    <p className="text-[10px] uppercase text-sidebar-foreground/40">
                      USDT
                    </p>
                    <p className="font-medium">{formatUsdt(order.usdtAmount)}</p>
                  </div>
                  <div>
                    <p className="text-[10px] uppercase text-sidebar-foreground/40">
                      INR
                    </p>
                    <p className="font-medium text-sidebar-primary">
                      {formatInr(order.inrAmount)}
                    </p>
                  </div>
                </div>
                {(() => {
                  const payment = paymentDetailLines(order)
                  return (
                    <div className="rounded-xl border border-sidebar-border/70 bg-[#f8fbf8] p-3 text-xs dark:border-emerald-400/15 dark:bg-black/25">
                      <p className="font-semibold text-sidebar-foreground">
                        {payment.method}
                      </p>
                      <div className="mt-1 grid gap-1 sm:grid-cols-2">
                        {payment.lines.map((line) => (
                          <p
                            key={line}
                            className={cn(
                              'break-words text-sidebar-foreground/70 dark:text-sidebar-foreground/75',
                              payment.missing && 'text-rose-700 dark:text-rose-300',
                            )}
                          >
                            {line}
                          </p>
                        ))}
                      </div>
                      {payment.qrUrl && (
                        <div className="mt-3 overflow-hidden rounded-xl border border-sidebar-border bg-white p-2">
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img
                            src={payment.qrUrl}
                            alt="UPI QR"
                            className="h-32 w-32 object-contain"
                          />
                        </div>
                      )}
                    </div>
                  )
                })()}
                <div className="flex flex-wrap gap-1.5">
                  <button
                    type="button"
                    onClick={() => setSelectedOrder(order)}
                    className="inline-flex items-center gap-1 rounded-lg border border-sidebar-border bg-white px-2.5 py-1.5 text-xs font-semibold text-sidebar-primary"
                  >
                    <Eye className="h-3.5 w-3.5" />
                    Payment Details
                  </button>
                  {actions.map((action) => (
                    <button
                      key={action.key}
                      type="button"
                      disabled={busyId === order.rawId}
                      onClick={() => runAction(order.rawId, action.key)}
                      className={cn(
                        'rounded-lg border px-2.5 py-1.5 text-xs font-semibold disabled:opacity-50',
                        action.className,
                      )}
                    >
                      {action.label}
                    </button>
                  ))}
                </div>
              </article>
            ))
          )}
        </div>
      </div>
      <OrderDetailsDialog
        order={selectedOrder}
        onClose={() => setSelectedOrder(null)}
      />
    </div>
  )
}
