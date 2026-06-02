import { createServerClient } from '@supabase/ssr'
import { NextResponse, type NextRequest } from 'next/server'
import { fetchProfileRole } from '@/lib/auth/profile-role'
import { resolvePostAuthPath } from '@/lib/auth/redirect-path'
import { getSupabasePublicEnv, hasSupabasePublicEnv } from '@/lib/supabase/env'

const MARKETING_HOSTS = new Set(['amotcx.com', 'www.amotcx.com'])
const APP_HOST = 'app.amotcx.com'

const LEGACY_APP_PATHS: Record<string, string> = {
  '/signup': '/register',
  '/dashboard/create-order': '/create-order',
  '/dashboard/transactions': '/transactions',
  '/dashboard/referrals': '/referrals',
  '/dashboard/wallet': '/wallet',
  '/dashboard/payment-methods': '/payment-methods',
  '/dashboard/profile': '/profile',
  '/dashboard/support': '/support',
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
    pathname === '/payment-methods' ||
    pathname === '/profile' ||
    pathname === '/support' ||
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
    pathname === '/payment-methods' ||
    pathname === '/profile' ||
    pathname === '/support'
  )
}

function redirectWithSessionToUrl(
  sessionResponse: NextResponse,
  url: URL,
) {
  const redirect = NextResponse.redirect(url)
  sessionResponse.cookies.getAll().forEach((cookie) => {
    redirect.cookies.set(cookie)
  })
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
  const redirect = NextResponse.redirect(url)
  sessionResponse.cookies.getAll().forEach((cookie) => {
    redirect.cookies.set(cookie)
  })
  return redirect
}

export async function updateSession(request: NextRequest) {
  let supabaseResponse = NextResponse.next({
    request,
  })
  const pathname = request.nextUrl.pathname
  const host = request.headers.get('host')?.split(':')[0] ?? ''
  const isMarketingHost = MARKETING_HOSTS.has(host)
  const isAppHost = host === APP_HOST
  const legacyPath = LEGACY_APP_PATHS[pathname]
  const isDashboard = isProtectedAppPath(pathname)
  const isAdmin = pathname === '/admin' || pathname.startsWith('/admin/')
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

  // With Fluid compute, don't put this client in a global environment
  // variable. Always create a new one on each request.
  const { url, anonKey } = getSupabasePublicEnv()

  const supabase = createServerClient(
    url,
    anonKey,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll()
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value }) =>
            request.cookies.set(name, value),
          )
          supabaseResponse = NextResponse.next({
            request,
          })
          cookiesToSet.forEach(({ name, value, options }) =>
            supabaseResponse.cookies.set(name, value, options),
          )
        },
      },
    },
  )

  // Do not run code between createServerClient and
  // supabase.auth.getUser(). A simple mistake could make it very hard to debug
  // issues with users being randomly logged out.

  // IMPORTANT: If you remove getUser() and you use server-side rendering
  // with the Supabase client, your users may be randomly logged out.
  const {
    data: { user },
  } = await supabase.auth.getUser()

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

  // IMPORTANT: You *must* return the supabaseResponse object as it is.
  // If you're creating a new response object with NextResponse.next() make sure to:
  // 1. Pass the request in it, like so:
  //    const myNewResponse = NextResponse.next({ request })
  // 2. Copy over the cookies, like so:
  //    myNewResponse.cookies.setAll(supabaseResponse.cookies.getAll())
  // 3. Change the myNewResponse object to fit your needs, but avoid changing
  //    the cookies!
  // 4. Finally:
  //    return myNewResponse
  // If this is not done, you may be causing the browser and server to go out
  // of sync and terminate the user's session prematurely!

  return supabaseResponse
}
