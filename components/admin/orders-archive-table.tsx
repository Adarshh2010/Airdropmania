'use client'

import { useCallback, useEffect, useMemo, useState } from 'react'
import { Eye, Loader2, RefreshCw, Search } from 'lucide-react'
import { Input } from '@/components/ui/input'
import { Button } from '@/components/ui/button'
import {
  fetchAdminOrders,
  mapAdminOrder,
  type AdminOrderView,
} from '@/lib/db/admin'
import type { OrderStatus } from '@/lib/db/types'
import { formatInr, formatUsdt, networkLabel, paymentLabel } from '@/lib/db/format'
import { StatusBadge } from '@/components/admin/status-badge'
import { OrderDetailsDialog } from '@/components/admin/order-details-dialog'
import { cn } from '@/lib/utils'

export function OrdersArchiveTable({
  statuses,
  emptyLabel,
}: {
  statuses: OrderStatus[]
  emptyLabel: string
}) {
  const [orders, setOrders] = useState<AdminOrderView[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [search, setSearch] = useState('')
  const [selectedOrder, setSelectedOrder] = useState<AdminOrderView | null>(null)

  const load = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const rows = await fetchAdminOrders({ statuses })
      setOrders(rows.map(mapAdminOrder))
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load orders.')
    } finally {
      setLoading(false)
    }
  }, [statuses])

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
        o.userName.toLowerCase().includes(q),
    )
  }, [orders, search])

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <div className="relative max-w-md flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-sidebar-foreground/40" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search orders…"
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
        <div className="overflow-x-auto">
          <table className="w-full min-w-[900px] text-left text-sm">
            <thead>
              <tr className="border-b border-sidebar-border/80 bg-[#f7faf7] text-[11px] font-semibold uppercase tracking-[0.1em] text-sidebar-foreground/45">
                <th className="px-4 py-3">Order</th>
                <th className="px-4 py-3">User</th>
                <th className="px-4 py-3">Network</th>
                <th className="px-4 py-3">USDT</th>
                <th className="px-4 py-3">INR</th>
                <th className="px-4 py-3">Payout</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Details</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={8} className="px-4 py-16 text-center">
                    <Loader2 className="mx-auto h-6 w-6 animate-spin text-sidebar-primary" />
                  </td>
                </tr>
              ) : filtered.length === 0 ? (
                <tr>
                  <td
                    colSpan={8}
                    className="px-4 py-16 text-center text-sidebar-foreground/50"
                  >
                    {emptyLabel}
                  </td>
                </tr>
              ) : (
                filtered.map((order) => (
                  <tr
                    key={order.rawId}
                    className="border-b border-sidebar-border/50 transition-colors hover:bg-[#f9fbf9]"
                  >
                    <td className="px-4 py-3">
                      <p className="font-medium">{order.displayId}</p>
                      <p className="text-xs text-sidebar-foreground/45">
                        {order.createdAtLabel}
                      </p>
                    </td>
                    <td className="px-4 py-3">
                      <p className="font-medium">{order.userName}</p>
                      <p className="text-xs text-sidebar-foreground/55">
                        {order.email}
                      </p>
                    </td>
                    <td className="px-4 py-3">
                      {networkLabel(order.network)}
                    </td>
                    <td className="px-4 py-3 font-medium">
                      {formatUsdt(order.usdtAmount)}
                    </td>
                    <td className="px-4 py-3 font-medium text-sidebar-primary">
                      {formatInr(order.inrAmount)}
                    </td>
                    <td className="px-4 py-3 text-xs">
                      {paymentLabel(order.paymentMode)}
                    </td>
                    <td className="px-4 py-3">
                      <StatusBadge status={order.status} />
                    </td>
                    <td className="px-4 py-3">
                      <button
                        type="button"
                        onClick={() => setSelectedOrder(order)}
                        className="inline-flex items-center gap-1 rounded-lg border border-sidebar-border px-2 py-1 text-xs font-medium text-sidebar-primary hover:bg-sidebar-primary/5"
                      >
                        <Eye className="h-3.5 w-3.5" />
                        Details
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
      <OrderDetailsDialog
        order={selectedOrder}
        onClose={() => setSelectedOrder(null)}
      />
    </div>
  )
}
