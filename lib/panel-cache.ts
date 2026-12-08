/**
 * Instant-launch cache for the user panel.
 *
 * The panel remembers the last profile, balance and recent activity in
 * localStorage so a returning user sees real numbers immediately instead of
 * skeletons, while fresh data loads in the background.
 *
 * Safety: the cache is tagged with the user id and is only used when the
 * Supabase session cookie in this browser belongs to that same user. It is
 * wiped on sign-out.
 */

const KEY = 'amotcx:panel-cache:v1'

export type PanelCache = {
  userId: string
  user?: {
    email: string
    name: string
    phone: string
    initials: string
    profile: unknown
  }
  balance?: number
  orders?: unknown[]
  swpPlan?: unknown | null
  savedAt?: number
}

function base64UrlDecode(value: string) {
  const normalized = value.replace(/-/g, '+').replace(/_/g, '/')
  const padded = normalized + '='.repeat((4 - (normalized.length % 4)) % 4)
  const binary = atob(padded)
  const bytes = Uint8Array.from(binary, (c) => c.charCodeAt(0))
  return new TextDecoder().decode(bytes)
}

/** User id from the Supabase auth cookie in this browser (no network). */
export function getCookieSessionUserId(): string | null {
  if (typeof document === 'undefined') return null
  try {
    const cookies = document.cookie.split('; ').map((c) => {
      const i = c.indexOf('=')
      return [c.slice(0, i), decodeURIComponent(c.slice(i + 1))] as const
    })
    const auth = cookies.filter(([name]) => /^sb-[a-z0-9]+-auth-token(\.\d+)?$/.test(name))
    if (!auth.length) return null
    // Chunked cookies are named .0, .1, ... and must be joined in order.
    auth.sort(([a], [b]) => {
      const ai = Number(a.split('.').pop()) || 0
      const bi = Number(b.split('.').pop()) || 0
      return ai - bi
    })
    let raw = auth.map(([, v]) => v).join('')
    if (raw.startsWith('base64-')) raw = base64UrlDecode(raw.slice(7))
    const session = JSON.parse(raw) as { user?: { id?: string } }
    return typeof session.user?.id === 'string' ? session.user.id : null
  } catch {
    return null
  }
}

export function readPanelCache(): PanelCache | null {
  if (typeof window === 'undefined') return null
  try {
    const parsed = JSON.parse(window.localStorage.getItem(KEY) ?? 'null') as PanelCache | null
    if (!parsed?.userId) return null
    const sessionUserId = getCookieSessionUserId()
    if (!sessionUserId || sessionUserId !== parsed.userId) return null
    return parsed
  } catch {
    return null
  }
}

export function writePanelCache(userId: string, patch: Omit<Partial<PanelCache>, 'userId'>) {
  if (typeof window === 'undefined' || !userId) return
  try {
    const current = JSON.parse(window.localStorage.getItem(KEY) ?? 'null') as PanelCache | null
    const base = current?.userId === userId ? current : { userId }
    window.localStorage.setItem(KEY, JSON.stringify({ ...base, ...patch, userId, savedAt: Date.now() }))
  } catch {
    /* storage full or blocked: the panel still works, just without the instant cache */
  }
}

export function clearPanelCache() {
  if (typeof window === 'undefined') return
  try {
    window.localStorage.removeItem(KEY)
  } catch {
    /* ignore */
  }
}
