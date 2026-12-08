'use client'

import { useCallback, useEffect, useMemo, useState } from 'react'
import { Loader2, RefreshCw, Search, Shield } from 'lucide-react'
import { PageHeader } from '@/components/admin/page-header'
import { WalletAdjustPanel } from '@/components/admin/wallet-adjust-panel'
import { Input } from '@/components/ui/input'
import { Button } from '@/components/ui/button'
import { fetchAdminUsers } from '@/lib/db/admin'
import type { Profile } from '@/lib/db/types'
import { getInitials } from '@/lib/db/format'
import { cn } from '@/lib/utils'

export default function AdminUsersPage() {
  const [users, setUsers] = useState<Profile[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [search, setSearch] = useState('')
  const [adjustEmail, setAdjustEmail] = useState<string | null>(null)

  const load = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      setUsers(await fetchAdminUsers())
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load users.')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    load()
  }, [load])

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase()
    if (!q) return users
    return users.filter(
      (u) =>
        u.email.toLowerCase().includes(q) ||
        (u.full_name ?? '').toLowerCase().includes(q) ||
        (u.phone ?? '').includes(q),
    )
  }, [users, search])

  return (
    <>
      <PageHeader
        title="Users"
        description="All registered profiles. Admins are highlighted."
      />

      <WalletAdjustPanel pickedEmail={adjustEmail} />

      <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center">
        <div className="relative max-w-md flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-sidebar-foreground/40" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search name, email, phone…"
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
        <p className="mb-4 rounded-xl bg-rose-50 px-4 py-3 text-sm text-rose-800 ring-1 ring-rose-100">
          {error}
        </p>
      )}

      <div className="overflow-hidden rounded-2xl border border-sidebar-border/80 bg-white shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[820px] text-left text-sm">
            <thead>
              <tr className="border-b border-sidebar-border/80 bg-[#f7faf7] text-[11px] font-semibold uppercase tracking-[0.1em] text-sidebar-foreground/45">
                <th className="px-4 py-3">User</th>
                <th className="px-4 py-3">Email</th>
                <th className="px-4 py-3">Phone</th>
                <th className="px-4 py-3">Role</th>
                <th className="px-4 py-3">Joined</th>
                <th className="px-4 py-3 text-right">Wallet</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={6} className="px-4 py-16 text-center">
                    <Loader2 className="mx-auto h-6 w-6 animate-spin text-sidebar-primary" />
                  </td>
                </tr>
              ) : filtered.length === 0 ? (
                <tr>
                  <td
                    colSpan={6}
                    className="px-4 py-16 text-center text-sidebar-foreground/50"
                  >
                    No users found
                  </td>
                </tr>
              ) : (
                filtered.map((user) => (
                  <tr
                    key={user.id}
                    className="border-b border-sidebar-border/50 transition-colors hover:bg-[#f9fbf9]"
                  >
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-3">
                        <div className="flex h-9 w-9 items-center justify-center rounded-full bg-sidebar-primary/10 text-xs font-semibold text-sidebar-primary">
                          {getInitials(
                            user.full_name ?? '',
                            user.email,
                          )}
                        </div>
                        <span className="font-medium text-sidebar-foreground">
                          {user.full_name?.trim() || '—'}
                        </span>
                      </div>
                    </td>
                    <td className="px-4 py-3 text-sidebar-foreground/80">
                      {user.email}
                    </td>
                    <td className="px-4 py-3 text-sidebar-foreground/70">
                      {user.phone || '—'}
                    </td>
                    <td className="px-4 py-3">
                      {user.role === 'admin' ? (
                        <span className="inline-flex items-center gap-1 rounded-full bg-sidebar-primary/10 px-2.5 py-1 text-[11px] font-semibold text-sidebar-primary ring-1 ring-sidebar-primary/20">
                          <Shield className="h-3 w-3" />
                          Admin
                        </span>
                      ) : (
                        <span className="rounded-full bg-sidebar-accent px-2.5 py-1 text-[11px] font-medium text-sidebar-foreground/60">
                          User
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-xs text-sidebar-foreground/50">
                      {new Date(user.created_at).toLocaleDateString('en-IN', {
                        day: '2-digit',
                        month: 'short',
                        year: 'numeric',
                      })}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => {
                          // Re-trigger even when the same user is picked twice.
                          setAdjustEmail(null)
                          window.setTimeout(() => setAdjustEmail(user.email), 0)
                        }}
                        className="h-8 rounded-lg text-[12.5px]"
                      >
                        Adjust funds
                      </Button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </>
  )
}
