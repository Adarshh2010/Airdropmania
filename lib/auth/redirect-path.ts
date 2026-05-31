/**
 * Resolve post-login destination from profile role and optional ?next= path.
 */
const LEGACY_NEXT_PATHS: Record<string, string> = {
  '/signup': '/register',
  '/dashboard/create-order': '/create-order',
  '/dashboard/transactions': '/transactions',
  '/dashboard/referrals': '/referrals',
  '/dashboard/payment-methods': '/payment-methods',
  '/dashboard/profile': '/profile',
  '/dashboard/support': '/support',
}

function normalizeNextPath(next?: string | null) {
  if (!next?.startsWith('/')) return null
  return LEGACY_NEXT_PATHS[next] ?? next
}

export function resolvePostAuthPath(
  role: string | null | undefined,
  next?: string | null,
): string {
  const isAdmin = role === 'admin'
  const safeNext = normalizeNextPath(next)

  if (isAdmin) {
    if (safeNext?.startsWith('/admin')) return safeNext
    return '/admin'
  }

  if (safeNext?.startsWith('/admin')) return '/dashboard'
  return safeNext ?? '/dashboard'
}
