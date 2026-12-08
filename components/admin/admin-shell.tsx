'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { usePathname, useRouter } from 'next/navigation'
import {
  LayoutDashboard,
  Clock,
  CheckCircle,
  XCircle,
  Users,
  LogOut,
  Menu,
  X,
  ShieldCheck,
  Loader2,
  FileCheck,
  Gift,
  Wallet,
  Repeat2,
  Code2,
  Activity,
  PlusCircle,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { signOut } from '@/lib/auth'
import { useAdminAccess } from '@/lib/hooks/use-admin-access'
import { cn } from '@/lib/utils'
import { BrandMark } from '@/components/brand-mark'
import { ThemeToggle } from '@/components/theme-toggle'

const navItems = [
  { name: 'Dashboard', href: '/admin', icon: LayoutDashboard, exact: true },
  { name: 'System Health', href: '/admin/system-health', icon: Activity },
  { name: 'Pending Orders', href: '/admin/pending', icon: Clock },
  { name: 'Completed Orders', href: '/admin/completed', icon: CheckCircle },
  { name: 'Rejected Orders', href: '/admin/rejected', icon: XCircle },
  { name: 'Users', href: '/admin/users', icon: Users },
  { name: 'Add / Deduct Funds', href: '/admin/balances', icon: PlusCircle },
  { name: 'KYC Review', href: '/admin/kyc', icon: FileCheck },
  { name: 'Referrals', href: '/admin/referrals', icon: Gift },
  { name: 'Wallets', href: '/admin/wallet', icon: Wallet },
  { name: 'SWP', href: '/admin/swp', icon: Repeat2 },
  { name: 'Developers', href: '/admin/developers', icon: Code2 },
]

function NavLink({
  item,
  pathname,
  navigatingHref,
  onNavigate,
}: {
  item: (typeof navItems)[0]
  pathname: string
  navigatingHref?: string | null
  onNavigate?: (href: string) => void
}) {
  const isActive = item.exact
    ? pathname === item.href
    : pathname === item.href || pathname.startsWith(`${item.href}/`)

  return (
    <Link
      href={item.href}
      onClick={() => onNavigate?.(item.href)}
      className={cn(
        'group flex transform-gpu items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-all duration-150 active:scale-[0.985]',
        isActive
          ? 'bg-sidebar-primary text-sidebar-primary-foreground shadow-[0_8px_24px_rgba(0,103,49,0.22)]'
          : 'text-sidebar-foreground/70 hover:bg-white/70 hover:text-sidebar-foreground',
        navigatingHref === item.href && !isActive ? 'bg-white/80 text-sidebar-foreground' : '',
      )}
    >
      <item.icon
        className={cn(
          'h-4 w-4 shrink-0',
          isActive
            ? 'text-sidebar-primary-foreground'
            : 'text-sidebar-primary/80 group-hover:text-sidebar-primary',
        )}
      />
      {item.name}
    </Link>
  )
}

export function AdminShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname()
  const currentPath = pathname ?? '/admin'
  const router = useRouter()
  const { loading, denied, name, email, initials } = useAdminAccess()
  const [mobileOpen, setMobileOpen] = useState(false)
  const [navigatingHref, setNavigatingHref] = useState<string | null>(null)

  useEffect(() => {
    navItems.forEach((item) => router.prefetch(item.href))
  }, [router])

  useEffect(() => {
    setNavigatingHref(null)
    setMobileOpen(false)
  }, [currentPath])

  const handleLogout = async () => {
    await signOut()
    router.refresh()
    router.push('/login')
  }

  const handleNavigate = (href: string) => {
    if (href !== currentPath) setNavigatingHref(href)
    setMobileOpen(false)
  }

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#f4f7f4] dark:bg-[#020806]">
        <div className="flex items-center gap-3 rounded-2xl border border-sidebar-border bg-white px-6 py-4 shadow-sm dark:border-white/10 dark:bg-white/5">
          <Loader2 className="h-5 w-5 animate-spin text-sidebar-primary" />
          <span className="text-sm font-medium text-sidebar-foreground">
            Verifying admin access…
          </span>
        </div>
      </div>
    )
  }

  if (denied) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#f4f7f4] p-6 dark:bg-[#020806]">
        <div className="max-w-md rounded-2xl border border-amber-200 bg-white p-8 text-center shadow-lg dark:border-amber-300/20 dark:bg-white/5">
          <ShieldCheck className="mx-auto h-10 w-10 text-amber-600" />
          <h1 className="mt-4 text-xl font-semibold text-sidebar-foreground">
            Admin access required
          </h1>
          <p className="mt-2 text-sm text-sidebar-foreground/60">
            Your account does not have admin privileges. Ask an operator to set{' '}
            <code className="rounded bg-sidebar-accent px-1.5 py-0.5 text-xs">
              role = admin
            </code>{' '}
            on your profile in Supabase.
          </p>
          <Button asChild className="mt-6 w-full bg-sidebar-primary hover:bg-sidebar-primary/90">
            <Link href="/dashboard">Back to dashboard</Link>
          </Button>
        </div>
      </div>
    )
  }

  const sidebar = (
    <>
      <div className="flex h-16 items-center gap-3 border-b border-sidebar-border/80 px-5">
        <BrandMark size="md" />
        <div>
          <p className="font-serif text-base font-semibold leading-tight text-sidebar-foreground">
            OTC Admin
          </p>
          <p className="text-[11px] uppercase tracking-[0.14em] text-sidebar-foreground/45">
            Operations desk
          </p>
        </div>
      </div>

      <nav className="flex-1 space-y-1 overflow-y-auto p-3">
        {navItems.map((item) => (
          <NavLink
            key={item.href}
            item={item}
            pathname={currentPath}
            navigatingHref={navigatingHref}
            onNavigate={handleNavigate}
          />
        ))}
      </nav>

      <div className="border-t border-sidebar-border/80 p-3">
        <div className="mb-2 flex items-center justify-between rounded-xl bg-white/80 px-3 py-2 ring-1 ring-sidebar-border/60 dark:bg-white/5 dark:ring-white/10">
          <span className="text-xs font-medium text-sidebar-foreground/60">Appearance</span>
          <ThemeToggle />
        </div>
        <div className="mb-2 flex items-center gap-3 rounded-xl bg-white/80 px-3 py-2.5 ring-1 ring-sidebar-border/60 dark:bg-white/5 dark:ring-white/10">
          <div className="flex h-9 w-9 items-center justify-center rounded-full bg-sidebar-primary/15 text-xs font-semibold text-sidebar-primary">
            {initials}
          </div>
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-medium text-sidebar-foreground">{name}</p>
            <p className="truncate text-xs text-sidebar-foreground/50">{email}</p>
          </div>
        </div>
        <Button
          variant="ghost"
          onClick={handleLogout}
          className="w-full justify-start gap-2 text-sidebar-foreground/70 hover:bg-white/70 hover:text-sidebar-foreground"
        >
          <LogOut className="h-4 w-4" />
          Log out
        </Button>
      </div>
    </>
  )

  return (
    <div className="min-h-screen bg-[#f0f4f1] dark:bg-[#020806]">
      <div
        className={cn(
          'fixed left-0 right-0 top-0 z-[70] h-0.5 origin-left bg-sidebar-primary transition-transform duration-300',
          navigatingHref ? 'scale-x-100' : 'scale-x-0',
        )}
      />
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-[248px] flex-col border-r border-sidebar-border/80 bg-[linear-gradient(180deg,#fafcf9,#f3f6f2)] shadow-[12px_0_40px_-32px_rgba(12,40,24,0.25)] dark:bg-[linear-gradient(180deg,#07110c,#020806)] dark:shadow-[12px_0_40px_-32px_rgba(0,0,0,0.7)] lg:flex">
        {sidebar}
      </aside>

      <header className="sticky top-0 z-20 flex h-14 items-center justify-between border-b border-sidebar-border/80 bg-white/90 px-4 backdrop-blur-md dark:bg-[#07110c]/90 lg:hidden">
        <Link href="/admin" className="flex items-center gap-2">
          <BrandMark size="sm" />
          <span className="font-semibold text-sidebar-foreground">OTC Admin</span>
        </Link>
        <div className="flex items-center gap-2">
          <ThemeToggle />
          <Button variant="ghost" size="icon" onClick={() => setMobileOpen(true)}>
            <Menu className="h-5 w-5" />
          </Button>
        </div>
      </header>

      {mobileOpen && (
        <>
          <button
            type="button"
            aria-label="Close menu"
            className="fixed inset-0 z-40 bg-black/40 lg:hidden"
            onClick={() => setMobileOpen(false)}
          />
          <aside className="fixed inset-y-0 left-0 z-50 flex w-72 flex-col bg-[#f7faf7] shadow-2xl dark:bg-[#07110c] lg:hidden">
            <div className="flex h-14 items-center justify-end px-3">
              <Button variant="ghost" size="icon" onClick={() => setMobileOpen(false)}>
                <X className="h-5 w-5" />
              </Button>
            </div>
            {sidebar}
          </aside>
        </>
      )}

      <main className="lg:pl-[248px]">
        <div className="mx-auto min-h-screen max-w-[1440px] px-4 py-5 sm:px-6 lg:px-8 lg:py-7">
          {children}
        </div>
      </main>
    </div>
  )
}
