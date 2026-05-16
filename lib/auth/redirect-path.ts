/**
 * Resolve post-login destination from profile role and optional ?next= path.
 */
export function resolvePostAuthPath(
  role: string | null | undefined,
  next?: string | null,
): string {
  const isAdmin = role === 'admin'
  const safeNext = next?.startsWith('/') ? next : null

  if (isAdmin) {
    if (safeNext?.startsWith('/admin')) return safeNext
    return '/admin'
  }

  if (safeNext?.startsWith('/admin')) return '/dashboard'
  return safeNext ?? '/dashboard'
}
