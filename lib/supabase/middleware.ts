import { createServerClient } from '@supabase/ssr'
import { NextResponse, type NextRequest } from 'next/server'
import { fetchProfileRole } from '@/lib/auth/profile-role'
import { resolvePostAuthPath } from '@/lib/auth/redirect-path'
import { getSupabasePublicEnv, hasSupabasePublicEnv } from '@/lib/supabase/env'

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
  const isDashboard = pathname === '/dashboard' || pathname.startsWith('/dashboard/')
  const isAdmin = pathname === '/admin' || pathname.startsWith('/admin/')
  const isAuthPage = pathname === '/login' || pathname === '/signup'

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
