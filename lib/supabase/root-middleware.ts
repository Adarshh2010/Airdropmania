import { createServerClient } from '@supabase/ssr'
import { NextResponse, type NextRequest } from 'next/server'
import { sha256SessionFingerprint } from '@/lib/auth/session-fingerprint'

const MARKETING_HOSTS = new Set(['amotcx.com', 'www.amotcx.com'])
const APP_HOST = 'app.amotcx.com'
const SESSION_FINGERPRINT_COOKIE = 'amotcx_session_fp'
const SESSION_VALIDATED_COOKIE = 'amotcx_session_validated'
const encoder = new TextEncoder()

const LEGACY_APP_PATHS: Record<string, string> = {
  '/signup': '/register',
  '/dashboard/create-order': '/create-order',
  '/dashboard/transactions': '/transactions',
  '/dashboard/referrals': '/referrals',
  '/dashboard/wallet': '/wallet',
  '/dashboard/swp': '/swp',
  '/dashboard/payment-methods': '/payment-methods',
  '/dashboard/profile': '/profile',
  '/dashboard/support': '/support',
}

const LEGACY_NEXT_PATHS: Record<string, string> = {
  '/signup': '/register',
  '/dashboard/create-order': '/create-order',
  '/dashboard/transactions': '/transactions',
  '/dashboard/referrals': '/referrals',
  '/dashboard/payment-methods': '/payment-methods',
  '/dashboard/profile': '/profile',
  '/dashboard/support': '/support',
}

function getSupabasePublicEnv() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY

  if (!url || !anonKey) {
    throw new Error(
      'Supabase is not configured. Add NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY to .env.local, then restart dev server.',
    )
  }

  return { url, anonKey }
}

function hasSupabasePublicEnv() {
  return Boolean(
    process.env.NEXT_PUBLIC_SUPABASE_URL &&
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
  )
}

function isAppPath(pathname: string) {
  return (
    pathname === '/login' ||
    pathname === '/register' ||
    pathname === '/signup' ||
    pathname === '/forgot-password' ||
    pathname === '/update-password' ||
    pathname === '/dashboard' ||
    pathname.startsWith('/dashboard/') ||
    pathname === '/create-order' ||
    pathname === '/transactions' ||
    pathname === '/referrals' ||
    pathname === '/wallet' ||
    pathname === '/swp' ||
    pathname === '/payment-methods' ||
    pathname === '/profile' ||
    pathname === '/support' ||
    pathname === '/developers/portal' ||
    pathname.startsWith('/developers/portal/') ||
    pathname === '/admin' ||
    pathname.startsWith('/admin/') ||
    pathname.startsWith('/auth/')
  )
}

function isProtectedAppPath(pathname: string) {
  return (
    pathname === '/dashboard' ||
    pathname.startsWith('/dashboard/') ||
    pathname === '/create-order' ||
    pathname === '/transactions' ||
    pathname === '/referrals' ||
    pathname === '/wallet' ||
    pathname === '/swp' ||
    pathname === '/payment-methods' ||
    pathname === '/profile' ||
    pathname === '/support' ||
    pathname === '/developers/portal' ||
    pathname.startsWith('/developers/portal/')
  )
}

// Machine-to-machine endpoints that authenticate with their own shared secret.
const SECRET_AUTH_API_PATHS = new Set(['/api/wallet/detect-deposits', '/api/wallet/deposit-webhook'])

function isProtectedApiPath(pathname: string) {
  if (SECRET_AUTH_API_PATHS.has(pathname)) return false
  const isExternalDeveloperSandboxApi =
    pathname === '/api/developers/rates' ||
    pathname === '/api/developers/quotes'

  return (
    pathname.startsWith('/api/admin/') ||
    (pathname.startsWith('/api/developers/') && !isExternalDeveloperSandboxApi) ||
    pathname.startsWith('/api/wallet/') ||
    pathname.startsWith('/api/referrals/') ||
    pathname.startsWith('/api/notifications/')
  )
}

function hasSupabaseAuthCookie(request: NextRequest) {
  return request.cookies
    .getAll()
    .some(({ name }) => name.startsWith('sb-') && name.includes('-auth-token'))
}

function normalizeNextPath(next?: string | null) {
  if (!next?.startsWith('/') || next.startsWith('//')) return null
  const normalized = LEGACY_NEXT_PATHS[next] ?? next
  if (
    normalized === '/login' ||
    normalized === '/register' ||
    normalized === '/signup' ||
    normalized === '/forgot-password' ||
    normalized === '/update-password' ||
    normalized.startsWith('/auth/')
  ) {
    return null
  }
  return normalized
}

function resolvePostAuthPath(role: string | null | undefined, next?: string | null) {
  const isAdmin = role === 'admin'
  const safeNext = normalizeNextPath(next)

  if (isAdmin) {
    if (safeNext?.startsWith('/admin')) return safeNext
    return '/admin'
  }

  if (safeNext?.startsWith('/admin')) return '/dashboard'
  return safeNext ?? '/dashboard'
}

async function sha256Hex(value: string) {
  const digest = await crypto.subtle.digest('SHA-256', encoder.encode(value))
  return Array.from(new Uint8Array(digest))
    .map((byte) => byte.toString(16).padStart(2, '0'))
    .join('')
}

function normalizeSessionFingerprint(value: string | undefined) {
  const fingerprint = value?.trim().toLowerCase() ?? ''
  return /^[a-f0-9]{64}$/.test(fingerprint) ? fingerprint : null
}

function clearSessionGuardCookies(response: NextResponse) {
  for (const name of [SESSION_FINGERPRINT_COOKIE, SESSION_VALIDATED_COOKIE]) {
    response.cookies.set(name, '', {
      httpOnly: true,
      sameSite: 'lax',
      secure: process.env.NODE_ENV === 'production',
      path: '/',
      maxAge: 0,
    })
  }
}

function setValidatedSessionCookie(response: NextResponse, fingerprint: string) {
  response.cookies.set(SESSION_VALIDATED_COOKIE, fingerprint, {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: 45,
  })
}

function copyCookies(source: NextResponse, target: NextResponse) {
  source.cookies.getAll().forEach((cookie) => {
    target.cookies.set(cookie)
  })
}

function redirectWithSessionToUrl(sessionResponse: NextResponse, url: URL) {
  const redirect = NextResponse.redirect(url)
  copyCookies(sessionResponse, redirect)
  return redirect
}

function redirectWithSession(
  request: NextRequest,
  sessionResponse: NextResponse,
  pathname: string,
  searchParams?: Record<string, string>,
) {
  const url = request.nextUrl.clone()
  url.pathname = pathname
  url.search = ''
  if (searchParams) {
    for (const [key, value] of Object.entries(searchParams)) {
      url.searchParams.set(key, value)
    }
  }
  return redirectWithSessionToUrl(sessionResponse, url)
}

async function fetchProfileRole(
  supabase: ReturnType<typeof createServerClient>,
  userId: string,
) {
  const { data: profile } = await supabase
    .from('profiles')
    .select('role')
    .eq('id', userId)
    .maybeSingle()

  return profile?.role ?? null
}

export async function middleware(request: NextRequest) {
  let supabaseResponse = NextResponse.next({ request })
  const pathname = request.nextUrl.pathname
  const host = request.headers.get('host')?.split(':')[0] ?? ''
  const isMarketingHost = MARKETING_HOSTS.has(host)
  const isAppHost = host === APP_HOST
  const legacyPath = LEGACY_APP_PATHS[pathname]
  const isDashboard = isProtectedAppPath(pathname)
  const isAdmin = pathname === '/admin' || pathname.startsWith('/admin/')
  const isProtectedApi = isProtectedApiPath(pathname)
  const isAuthPage =
    pathname === '/login' ||
    pathname === '/register' ||
    pathname === '/signup' ||
    pathname === '/forgot-password'

  if (legacyPath) {
    const url = request.nextUrl.clone()
    url.pathname = legacyPath
    if (isMarketingHost) url.host = APP_HOST
    return redirectWithSessionToUrl(supabaseResponse, url)
  }

  if (isMarketingHost && isAppPath(pathname)) {
    const url = request.nextUrl.clone()
    url.host = APP_HOST
    return redirectWithSessionToUrl(supabaseResponse, url)
  }

  if (isAppHost && (pathname === '/' || pathname === '/terms' || pathname === '/privacy')) {
    const url = request.nextUrl.clone()
    if (pathname === '/') {
      url.pathname = '/dashboard'
    } else {
      url.host = 'amotcx.com'
    }
    return redirectWithSessionToUrl(supabaseResponse, url)
  }

  if (!hasSupabasePublicEnv()) {
    if (isDashboard || isAdmin) {
      return redirectWithSession(request, supabaseResponse, '/login', {
        next: pathname,
      })
    }
    return supabaseResponse
  }

  const requiresUserLookup = isDashboard || isAdmin || isProtectedApi || isAuthPage
  if (!requiresUserLookup) {
    return supabaseResponse
  }

  if (!hasSupabaseAuthCookie(request)) {
    if (isProtectedApi) {
      return NextResponse.json({ error: 'Authentication required.' }, { status: 401 })
    }
    if (isDashboard || isAdmin) {
      return redirectWithSession(request, supabaseResponse, '/login', {
        next: pathname,
      })
    }
    return supabaseResponse
  }

  const { url, anonKey } = getSupabasePublicEnv()
  const supabase = createServerClient(url, anonKey, {
    cookies: {
      getAll() {
        return request.cookies.getAll()
      },
      setAll(cookiesToSet) {
        cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value))
        supabaseResponse = NextResponse.next({ request })
        cookiesToSet.forEach(({ name, value, options }) => {
          supabaseResponse.cookies.set(name, value, options)
        })
      },
    },
  })

  // getClaims() refreshes the session cookie when needed and verifies the
  // access token's signature locally against the project's published ES256
  // keys, so a slow or failed call to Supabase Auth can no longer bounce a
  // signed-in user to the login page. API routes still call getUser().
  const { data: claimsData } = await supabase.auth.getClaims()
  const claimsSubject = claimsData?.claims?.sub
  const user = typeof claimsSubject === 'string' && claimsSubject ? { id: claimsSubject } : null

  if (user && (isDashboard || isAdmin || isProtectedApi)) {
    const cookieFingerprint = normalizeSessionFingerprint(
      request.cookies.get(SESSION_FINGERPRINT_COOKIE)?.value,
    )
    let sessionFingerprint = cookieFingerprint
    let legacySessionFingerprint: string | null = null
    const validatedFingerprint = normalizeSessionFingerprint(
      request.cookies.get(SESSION_VALIDATED_COOKIE)?.value,
    )

    if (!sessionFingerprint) {
      const {
        data: { session },
      } = await supabase.auth.getSession()
      if (session?.access_token) {
        sessionFingerprint = await sha256SessionFingerprint(session.access_token)
        legacySessionFingerprint = await sha256Hex(session.access_token)
      }
    }

    const recentlyValidated =
      Boolean(sessionFingerprint) && validatedFingerprint === sessionFingerprint

    let isCurrentSession = recentlyValidated
    let sessionError: { message?: string } | null = null

    if (!recentlyValidated && sessionFingerprint) {
      const currentResult = await supabase.rpc('is_current_auth_session', {
        input_session_fingerprint: sessionFingerprint,
      })
      isCurrentSession = Boolean(currentResult.data)
      sessionError = currentResult.error

      // Existing sessions used the access-token hash. Accept that value until
      // the user signs in again, when the stable session-id hash is activated.
      if (
        (!isCurrentSession || sessionError) &&
        legacySessionFingerprint &&
        legacySessionFingerprint !== sessionFingerprint
      ) {
        const legacyResult = await supabase.rpc('is_current_auth_session', {
          input_session_fingerprint: legacySessionFingerprint,
        })
        if (!legacyResult.error && legacyResult.data) {
          sessionFingerprint = legacySessionFingerprint
          isCurrentSession = true
          sessionError = null
        } else if (legacyResult.error && !sessionError) {
          // No definite answer for the legacy fingerprint: do not sign out.
          sessionError = legacyResult.error
        }
      }
    }

    // Sign out only on a definite answer that this session was replaced by a
    // newer sign-in. A database error or timeout is not that answer: let the
    // request through (API routes still verify the user) and check again on
    // the next request instead of logging the user out.
    const definitelyReplaced = !sessionError && Boolean(sessionFingerprint) && !isCurrentSession
    if (sessionError) {
      console.warn('[session-guard] check failed; keeping session', {
        path: pathname,
        error: sessionError.message,
      })
    }

    if (definitelyReplaced) {
      if (sessionFingerprint) {
        await supabase.rpc('record_auth_session_rejected', {
          input_session_fingerprint: sessionFingerprint,
          input_user_agent: request.headers.get('user-agent'),
          input_device_info: {
            source: 'proxy',
            path: pathname,
            secChUa: request.headers.get('sec-ch-ua'),
            secChUaPlatform: request.headers.get('sec-ch-ua-platform'),
          },
        })
      }

      await supabase.auth.signOut()

      if (isProtectedApi) {
        const jsonResponse = NextResponse.json(
          { error: 'This session has been signed out because your account was opened on another device.' },
          { status: 401 },
        )
        clearSessionGuardCookies(jsonResponse)
        copyCookies(supabaseResponse, jsonResponse)
        return jsonResponse
      }

      if (isAuthPage) return supabaseResponse

      const redirect = redirectWithSession(request, supabaseResponse, '/login', {
        next: pathname,
      })
      clearSessionGuardCookies(redirect)
      return redirect
    }

    // Keep the guard cookie alive for as long as the login is (sliding
    // 400 days, the browser maximum), renewed whenever the session is checked.
    if (sessionFingerprint && !sessionError && (!cookieFingerprint || !recentlyValidated)) {
      supabaseResponse.cookies.set(SESSION_FINGERPRINT_COOKIE, sessionFingerprint, {
        httpOnly: true,
        sameSite: 'lax',
        secure: process.env.NODE_ENV === 'production',
        path: '/',
        maxAge: 60 * 60 * 24 * 400,
      })
    }

    if (sessionFingerprint && !recentlyValidated && !sessionError) {
      setValidatedSessionCookie(supabaseResponse, sessionFingerprint)
    }
  }

  if (isAdmin) {
    if (!user) {
      return redirectWithSession(request, supabaseResponse, '/login', {
        next: pathname,
      })
    }

    const role = await fetchProfileRole(supabase, user.id)
    if (role !== 'admin') {
      return redirectWithSession(request, supabaseResponse, '/dashboard')
    }
  }

  if (isDashboard && !user) {
    return redirectWithSession(request, supabaseResponse, '/login', {
      next: pathname,
    })
  }

  if (isAuthPage && user) {
    const role = await fetchProfileRole(supabase, user.id)
    const next = request.nextUrl.searchParams.get('next')
    return redirectWithSession(
      request,
      supabaseResponse,
      resolvePostAuthPath(role, next),
    )
  }

  return supabaseResponse
}

export const config = {
  matcher: [
    '/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)',
  ],
}
