'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { Loader2, Minus, Plus, Search, Wallet, X } from 'lucide-react'
import { Input } from '@/components/ui/input'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'

type Adjustment = {
  id: string
  amount: number
  balanceAfter: number
  note: string
  createdAt: string
}

type UserHit = {
  id: string
  email: string | null
  name: string | null
  balance: number
  adjustments: Adjustment[]
}

const fmt = (n: number) =>
  n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 6 })

/**
 * Admin tool: find any user and add or deduct USDT from their wallet.
 * Every change goes through one atomic database function and is written to
 * the user's ledger as an admin adjustment with the note entered here.
 */
export function WalletAdjustPanel({ pickedEmail }: { pickedEmail?: string | null }) {
  const [query, setQuery] = useState('')
  const [results, setResults] = useState<UserHit[]>([])
  const [searching, setSearching] = useState(false)
  const [selected, setSelected] = useState<UserHit | null>(null)
  const [mode, setMode] = useState<'add' | 'deduct'>('add')
  const [amount, setAmount] = useState('')
  const [note, setNote] = useState('')
  const [confirming, setConfirming] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [done, setDone] = useState<string | null>(null)
  const panelRef = useRef<HTMLDivElement>(null)

  const search = useCallback(async (q: string, autoPickEmail?: string) => {
    if (q.trim().length < 2) {
      setResults([])
      return
    }
    setSearching(true)
    try {
      const res = await fetch(`/api/admin/wallet/adjust?q=${encodeURIComponent(q.trim())}`, {
        credentials: 'include',
        cache: 'no-store',
      })
      const data = (await res.json().catch(() => null)) as { users?: UserHit[]; error?: string } | null
      if (!res.ok) throw new Error(data?.error ?? 'Search failed.')
      const users = data?.users ?? []
      setResults(users)
      if (autoPickEmail) {
        const hit = users.find((u) => u.email?.toLowerCase() === autoPickEmail.toLowerCase())
        if (hit) setSelected(hit)
      }
      setSelected((current) => (current ? users.find((u) => u.id === current.id) ?? current : current))
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Search failed.')
    } finally {
      setSearching(false)
    }
  }, [])

  // Debounced search while typing.
  useEffect(() => {
    const id = window.setTimeout(() => void search(query), 250)
    return () => window.clearTimeout(id)
  }, [query, search])

  // "Adjust funds" from the users table.
  useEffect(() => {
    if (!pickedEmail) return
    setQuery(pickedEmail)
    setDone(null)
    setError(null)
    void search(pickedEmail, pickedEmail)
    panelRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }, [pickedEmail, search])

  const value = Number(amount)
  const validAmount = Number.isFinite(value) && value > 0
  const signed = mode === 'add' ? value : -value
  const preview = selected && validAmount ? selected.balance + signed : null
  const overdraw = preview !== null && preview < 0
  const canSubmit = Boolean(selected && validAmount && note.trim() && !overdraw && !submitting)

  async function submit() {
    if (!selected || !canSubmit) return
    setSubmitting(true)
    setError(null)
    try {
      const res = await fetch('/api/admin/wallet/adjust', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userId: selected.id, amount: signed, note: note.trim() }),
      })
      const data = (await res.json().catch(() => null)) as
        | { ok?: boolean; error?: string; result?: { balance: number } }
        | null
      if (!res.ok || !data?.ok) throw new Error(data?.error ?? 'Could not adjust balance.')
      const newBalance = Number(data.result?.balance ?? preview ?? 0)
      setDone(
        `${mode === 'add' ? 'Added' : 'Deducted'} ${fmt(value)} USDT ${mode === 'add' ? 'to' : 'from'} ${
          selected.email ?? 'user'
        }. New balance ${fmt(newBalance)} USDT.`,
      )
      setAmount('')
      setNote('')
      setConfirming(false)
      await search(query || selected.email || '', undefined)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not adjust balance.')
      setConfirming(false)
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div
      ref={panelRef}
      className="mb-6 scroll-mt-6 overflow-hidden rounded-2xl border border-sidebar-border/80 bg-white shadow-sm dark:bg-[var(--dashboard-panel-bg)]"
    >
      <div className="flex items-center gap-3 border-b border-sidebar-border/70 px-5 py-4">
        <span className="flex h-9 w-9 items-center justify-center rounded-full bg-sidebar-primary/10 text-sidebar-primary">
          <Wallet className="h-[18px] w-[18px]" />
        </span>
        <div>
          <h2 className="text-[15px] font-semibold text-sidebar-foreground">Adjust wallet balance</h2>
          <p className="text-[13px] text-sidebar-foreground/55">Add or deduct USDT for any user. Every change is logged.</p>
        </div>
      </div>

      <div className="grid gap-5 p-5 lg:grid-cols-[1fr_1.1fr]">
        {/* Find user */}
        <div className="min-w-0">
          <label className="mb-1.5 block text-[13px] font-medium text-sidebar-foreground/70">User</label>
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-sidebar-foreground/40" />
            <Input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Email, name or user id"
              className="h-11 rounded-xl pl-10"
            />
            {searching && (
              <Loader2 className="absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 animate-spin text-sidebar-foreground/40" />
            )}
          </div>

          <ul className="mt-2 max-h-64 space-y-1 overflow-y-auto">
            {results.map((u) => (
              <li key={u.id}>
                <button
                  type="button"
                  onClick={() => {
                    setSelected(u)
                    setDone(null)
                    setError(null)
                  }}
                  className={cn(
                    'flex w-full items-center justify-between gap-3 rounded-xl px-3 py-2.5 text-left transition-colors',
                    selected?.id === u.id
                      ? 'bg-sidebar-primary/10 ring-1 ring-sidebar-primary/25'
                      : 'hover:bg-sidebar-accent',
                  )}
                >
                  <span className="min-w-0">
                    <span className="block truncate text-[14px] font-medium text-sidebar-foreground">
                      {u.name || u.email || u.id}
                    </span>
                    <span className="block truncate text-[12.5px] text-sidebar-foreground/55">{u.email}</span>
                  </span>
                  <span className="shrink-0 text-right text-[13px] font-semibold tabular-nums text-sidebar-foreground">
                    {fmt(u.balance)} <span className="font-normal text-sidebar-foreground/50">USDT</span>
                  </span>
                </button>
              </li>
            ))}
            {!searching && query.trim().length >= 2 && results.length === 0 && (
              <li className="px-3 py-3 text-[13px] text-sidebar-foreground/50">No users match.</li>
            )}
          </ul>
        </div>

        {/* Adjust */}
        <div className="min-w-0">
          {selected ? (
            <div className="space-y-4">
              <div className="flex items-start justify-between gap-3 rounded-xl bg-sidebar-accent/60 px-4 py-3">
                <div className="min-w-0">
                  <p className="truncate text-[14px] font-semibold text-sidebar-foreground">
                    {selected.name || selected.email}
                  </p>
                  <p className="truncate text-[12.5px] text-sidebar-foreground/55">{selected.email}</p>
                </div>
                <div className="text-right">
                  <p className="text-[12px] text-sidebar-foreground/55">Current balance</p>
                  <p className="text-[16px] font-semibold tabular-nums text-sidebar-foreground">{fmt(selected.balance)} USDT</p>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-1 rounded-xl bg-sidebar-accent/60 p-1">
                {(['add', 'deduct'] as const).map((m) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => setMode(m)}
                    className={cn(
                      'flex h-10 items-center justify-center gap-1.5 rounded-lg text-[14px] font-semibold transition-colors',
                      mode === m
                        ? m === 'add'
                          ? 'bg-white text-emerald-700 shadow-sm dark:bg-[var(--dashboard-navigating)] dark:text-emerald-400'
                          : 'bg-white text-rose-700 shadow-sm dark:bg-[var(--dashboard-navigating)] dark:text-rose-400'
                        : 'text-sidebar-foreground/55',
                    )}
                  >
                    {m === 'add' ? <Plus className="h-4 w-4" /> : <Minus className="h-4 w-4" />}
                    {m === 'add' ? 'Add funds' : 'Deduct funds'}
                  </button>
                ))}
              </div>

              <div>
                <label className="mb-1.5 block text-[13px] font-medium text-sidebar-foreground/70">Amount (USDT)</label>
                <div className="relative">
                  <Input
                    inputMode="decimal"
                    value={amount}
                    onChange={(e) => setAmount(e.target.value.replace(/[^0-9.]/g, '').replace(/(\..*)\./g, '$1'))}
                    placeholder="0.50"
                    className="h-12 rounded-xl pr-16 text-[18px] font-semibold tabular-nums"
                  />
                  <span className="absolute right-4 top-1/2 -translate-y-1/2 text-[13px] text-sidebar-foreground/45">USDT</span>
                </div>
                {preview !== null && (
                  <p className={cn('mt-1.5 text-[13px] tabular-nums', overdraw ? 'text-rose-600' : 'text-sidebar-foreground/60')}>
                    {overdraw
                      ? `Cannot deduct more than the current balance (${fmt(selected.balance)} USDT).`
                      : `New balance will be ${fmt(preview)} USDT`}
                  </p>
                )}
              </div>

              <div>
                <label className="mb-1.5 block text-[13px] font-medium text-sidebar-foreground/70">Note (saved to the ledger)</label>
                <Input
                  value={note}
                  onChange={(e) => setNote(e.target.value.slice(0, 500))}
                  placeholder="e.g. Manual credit for TRC20 deposit, support ticket 1042"
                  className="h-11 rounded-xl"
                />
              </div>

              <AnimatePresence mode="wait" initial={false}>
                {confirming ? (
                  <motion.div
                    key="confirm"
                    initial={{ opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -4 }}
                    className={cn(
                      'rounded-xl p-4 ring-1',
                      mode === 'add' ? 'bg-emerald-50 ring-emerald-200 dark:bg-emerald-400/10 dark:ring-emerald-400/20' : 'bg-rose-50 ring-rose-200 dark:bg-rose-400/10 dark:ring-rose-400/20',
                    )}
                  >
                    <p className="text-[14px] font-medium text-sidebar-foreground">
                      {mode === 'add' ? 'Add' : 'Deduct'} <span className="tabular-nums">{fmt(value)} USDT</span>{' '}
                      {mode === 'add' ? 'to' : 'from'} {selected.email}?
                    </p>
                    <div className="mt-3 flex gap-2">
                      <Button
                        onClick={() => void submit()}
                        disabled={submitting}
                        className={cn('h-10 flex-1 rounded-xl text-white', mode === 'add' ? 'bg-emerald-600 hover:bg-emerald-700' : 'bg-rose-600 hover:bg-rose-700')}
                      >
                        {submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : 'Confirm'}
                      </Button>
                      <Button variant="outline" onClick={() => setConfirming(false)} disabled={submitting} className="h-10 rounded-xl">
                        Cancel
                      </Button>
                    </div>
                  </motion.div>
                ) : (
                  <motion.div key="cta" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
                    <Button
                      onClick={() => setConfirming(true)}
                      disabled={!canSubmit}
                      className="h-11 w-full rounded-xl bg-emerald-700 text-white hover:bg-emerald-800 disabled:bg-emerald-700/40 dark:bg-emerald-600 dark:hover:bg-emerald-500"
                    >
                      {mode === 'add' ? 'Add funds' : 'Deduct funds'}
                    </Button>
                  </motion.div>
                )}
              </AnimatePresence>

              {selected.adjustments.length > 0 && (
                <div>
                  <p className="mb-1.5 text-[13px] font-medium text-sidebar-foreground/70">Recent adjustments</p>
                  <ul className="divide-y divide-sidebar-border/60 rounded-xl ring-1 ring-sidebar-border/60">
                    {selected.adjustments.map((a) => (
                      <li key={a.id} className="flex items-center justify-between gap-3 px-3 py-2 text-[13px]">
                        <span className="min-w-0">
                          <span className="block truncate text-sidebar-foreground/80">{a.note || 'No note'}</span>
                          <span className="block text-[12px] text-sidebar-foreground/45">
                            {new Date(a.createdAt).toLocaleString('en-IN', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' })}
                          </span>
                        </span>
                        <span className={cn('shrink-0 font-semibold tabular-nums', a.amount >= 0 ? 'text-emerald-600' : 'text-rose-600')}>
                          {a.amount >= 0 ? '+' : ''}
                          {fmt(a.amount)}
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          ) : (
            <div className="flex h-full min-h-40 items-center justify-center rounded-xl border border-dashed border-sidebar-border px-4 text-center text-[13px] text-sidebar-foreground/50">
              Search and pick a user to add or deduct funds.
            </div>
          )}
        </div>
      </div>

      <AnimatePresence>
        {(error || done) && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            className="border-t border-sidebar-border/70"
          >
            <div className={cn('flex items-start justify-between gap-3 px-5 py-3 text-[13.5px]', error ? 'text-rose-700 dark:text-rose-400' : 'text-emerald-700 dark:text-emerald-400')}>
              <span>{error ?? done}</span>
              <button type="button" onClick={() => { setError(null); setDone(null) }} aria-label="Dismiss" className="shrink-0 opacity-60 hover:opacity-100">
                <X className="h-4 w-4" />
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}
