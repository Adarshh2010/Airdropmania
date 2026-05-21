import type { OrderStatus } from '@/lib/db/types'
import { cn } from '@/lib/utils'

const labels: Record<OrderStatus, string> = {
  draft: 'Draft',
  awaiting_verification: 'Awaiting verification',
  usdt_received: 'USDT received',
  inr_sent: 'INR sent',
  completed: 'Completed',
  refund_support: 'Refund support',
  rejected: 'Rejected',
  expired: 'Expired',
}

const styles: Record<OrderStatus, string> = {
  draft: 'bg-slate-100 text-slate-700 ring-slate-200',
  awaiting_verification: 'bg-amber-50 text-amber-800 ring-amber-200',
  usdt_received: 'bg-sky-50 text-sky-800 ring-sky-200',
  inr_sent: 'bg-violet-50 text-violet-800 ring-violet-200',
  completed: 'bg-emerald-50 text-emerald-800 ring-emerald-200',
  refund_support: 'bg-orange-50 text-orange-800 ring-orange-200',
  rejected: 'bg-rose-50 text-rose-800 ring-rose-200',
  expired: 'bg-slate-100 text-slate-700 ring-slate-200',
}

export function StatusBadge({ status }: { status: OrderStatus }) {
  return (
    <span
      className={cn(
        'inline-flex items-center rounded-full px-2.5 py-1 text-[11px] font-semibold ring-1',
        styles[status],
      )}
    >
      {labels[status]}
    </span>
  )
}
