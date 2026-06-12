'use client'

/* eslint-disable @next/next/no-img-element */

import { X, ExternalLink, Repeat2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import type { AdminOrderView } from '@/lib/db/admin'
import { formatInr, formatUsdt, networkLabel, paymentLabel } from '@/lib/db/format'
import { StatusBadge } from '@/components/admin/status-badge'

function DetailRow({
  label,
  value,
  mono,
}: {
  label: string
  value: string
  mono?: boolean
}) {
  return (
    <div className="min-w-0 rounded-xl border border-sidebar-border/70 bg-white/80 p-3">
      <p className="text-[10px] font-semibold uppercase tracking-[0.12em] text-sidebar-foreground/40">
        {label}
      </p>
      <p
        className={`mt-1 break-words text-sm font-medium text-sidebar-foreground ${
          mono ? 'font-mono text-xs' : ''
        }`}
      >
        {value || '—'}
      </p>
    </div>
  )
}

export function OrderDetailsDialog({
  order,
  onClose,
}: {
  order: AdminOrderView | null
  onClose: () => void
}) {
  if (!order) return null

  const snapshot = order.paymentSnapshot
  const paymentRows = [
    ['Order Source', order.isSwpOrder ? 'Smart Withdrawal Plan' : 'Manual order'],
    ['SWP Plan ID', order.swpPlanId ?? '—'],
    ['Payment Method Selected', paymentLabel(order.paymentMode)],
    ['Snapshot Method', snapshot?.method ? paymentLabel(snapshot.method) : '—'],
    ['Bank Name', snapshot?.bank_name ?? '—'],
    ['Account Holder', snapshot?.account_holder ?? '—'],
    ['Account Number', snapshot?.account_number ?? '—'],
    ['IFSC', snapshot?.ifsc ?? '—'],
    ['UPI', snapshot?.upi ?? '—'],
    ['UPI QR', snapshot?.upi_qr_url ? 'Available below' : '—'],
  ] as const

  return (
    <div className="fixed inset-0 z-50 flex items-end bg-black/30 p-3 backdrop-blur-sm sm:items-center sm:justify-center">
      <div className="max-h-[92vh] w-full overflow-hidden rounded-[1.5rem] border border-sidebar-border bg-[#f8fbf8] shadow-2xl sm:max-w-4xl">
        <div className="flex items-start justify-between gap-4 border-b border-sidebar-border/80 bg-white px-5 py-4">
          <div className="min-w-0">
            <p className="text-xs font-semibold uppercase tracking-[0.14em] text-sidebar-primary">
              Order Details
            </p>
            <h2 className="mt-1 truncate text-xl font-semibold text-sidebar-foreground">
              {order.displayId}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-sidebar-border bg-white text-sidebar-foreground/70 transition hover:bg-sidebar-accent"
            aria-label="Close order details"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="max-h-[calc(92vh-88px)] overflow-y-auto p-4 sm:p-5">
          <div className="mb-4 flex flex-wrap items-center gap-2">
            <StatusBadge status={order.status} />
            {order.isSwpOrder && (
              <span className="inline-flex items-center gap-1 rounded-full border border-sky-200 bg-sky-50 px-3 py-1.5 text-xs font-bold uppercase tracking-[0.12em] text-sky-800 dark:border-sky-400/20 dark:bg-sky-400/10 dark:text-sky-200">
                <Repeat2 className="h-3.5 w-3.5" />
                SWP order
              </span>
            )}
            {order.screenshotUrl && (
              <a
                href={order.screenshotUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 rounded-full border border-sidebar-border bg-white px-3 py-1.5 text-xs font-semibold text-sidebar-primary"
              >
                Proof Image
                <ExternalLink className="h-3 w-3" />
              </a>
            )}
          </div>

          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            <DetailRow label="Order ID" value={order.displayId} />
            <DetailRow label="Raw Order ID" value={order.rawId} mono />
            <DetailRow label="User ID" value={order.userId} mono />
            <DetailRow label="User Name" value={order.userName} />
            <DetailRow label="User Email" value={order.email} />
            <DetailRow label="Phone" value={order.phone} />
            <DetailRow label="Network" value={networkLabel(order.network)} />
            <DetailRow label="USDT Amount" value={formatUsdt(order.usdtAmount)} />
            <DetailRow label="INR Amount" value={formatInr(order.inrAmount)} />
            <DetailRow label="Exchange Rate" value={`₹${order.rate.toFixed(2)}`} />
            <DetailRow label="Transaction Hash" value={order.txHash || '—'} mono />
            <DetailRow label="Created At" value={order.createdAtLabel} />
            <DetailRow label="Updated At" value={order.updatedAtLabel} />
            <DetailRow label="Completed At" value={order.completedAtLabel} />
            <DetailRow label="Rejected At" value={order.rejectedAtLabel} />
            <DetailRow label="Admin Notes" value={order.adminNotes} />
          </div>

          <div className="mt-4 rounded-2xl border border-sidebar-border/80 bg-white p-4">
            <p className="text-sm font-semibold text-sidebar-foreground">
              Full Payment Details Used
            </p>
            <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {paymentRows.map(([label, value]) => (
                <DetailRow key={label} label={label} value={value} />
              ))}
            </div>
            {snapshot?.upi_qr_url && (
              <div className="mt-4 rounded-2xl border border-sidebar-border/80 bg-[#f8fbf8] p-4">
                <p className="text-xs font-semibold uppercase tracking-[0.12em] text-sidebar-foreground/45">
                  UPI QR
                </p>
                <div className="mt-3 inline-flex rounded-2xl border border-sidebar-border bg-white p-3">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={snapshot.upi_qr_url}
                    alt="UPI QR for payout"
                    className="h-56 w-56 object-contain"
                  />
                </div>
              </div>
            )}
          </div>

          <div className="mt-4 flex justify-end">
            <Button
              type="button"
              onClick={onClose}
              className="rounded-xl bg-sidebar-primary px-5 text-white hover:bg-sidebar-primary/90"
            >
              Done
            </Button>
          </div>
        </div>
      </div>
    </div>
  )
}
