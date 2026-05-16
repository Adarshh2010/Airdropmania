import { cn } from '@/lib/utils'
import type { LucideIcon } from 'lucide-react'

export function StatCard({
  label,
  value,
  hint,
  icon: Icon,
  accent = 'default',
}: {
  label: string
  value: string
  hint?: string
  icon: LucideIcon
  accent?: 'default' | 'primary' | 'amber' | 'emerald'
}) {
  const accents = {
    default: 'bg-white ring-sidebar-border/80',
    primary: 'bg-sidebar-primary/5 ring-sidebar-primary/20',
    amber: 'bg-amber-50/80 ring-amber-200/80',
    emerald: 'bg-emerald-50/80 ring-emerald-200/80',
  }

  const iconAccents = {
    default: 'bg-sidebar-accent text-sidebar-foreground/70',
    primary: 'bg-sidebar-primary/15 text-sidebar-primary',
    amber: 'bg-amber-100 text-amber-700',
    emerald: 'bg-emerald-100 text-emerald-700',
  }

  return (
    <div
      className={cn(
        'rounded-2xl p-5 ring-1 transition-shadow hover:shadow-md',
        accents[accent],
      )}
    >
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-xs font-medium uppercase tracking-[0.12em] text-sidebar-foreground/45">
            {label}
          </p>
          <p className="mt-2 text-2xl font-semibold tracking-tight text-sidebar-foreground">
            {value}
          </p>
          {hint && (
            <p className="mt-1 text-xs text-sidebar-foreground/50">{hint}</p>
          )}
        </div>
        <div
          className={cn(
            'flex h-10 w-10 items-center justify-center rounded-xl',
            iconAccents[accent],
          )}
        >
          <Icon className="h-5 w-5" />
        </div>
      </div>
    </div>
  )
}
