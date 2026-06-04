import { cookies } from 'next/headers'
import { NextResponse, type NextRequest } from 'next/server'
import {
  PASSWORD_RECOVERY_COOKIE,
  passwordRecoveryCookieOptions,
} from '@/lib/auth/recovery-session'
import {
  getClientIp,
  jsonError,
  rateLimit,
  requireSameOrigin,
} from '@/lib/security/api'
import { createClient } from '@/lib/supabase/server'

async function hasAuthenticatedRecoverySession() {
  const cookieStore = await cookies()
  const hasRecoveryCookie =
    cookieStore.get(PASSWORD_RECOVERY_COOKIE)?.value === '1'

  if (!hasRecoveryCookie) {
    return false
  }

  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()

  return Boolean(user)
}

export async function GET() {
  return NextResponse.json({
    recovery: await hasAuthenticatedRecoverySession(),
  })
}

export async function POST(request: NextRequest) {
  const originError = requireSameOrigin(request)
  if (originError) return originError

  const ipLimit = rateLimit('auth-recovery-session-post-ip', getClientIp(request), {
    limit: 30,
    windowMs: 60_000,
  })
  if (ipLimit) return ipLimit

  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user) {
    return jsonError('Authentication required.', 401)
  }

  const response = NextResponse.json({ recovery: true })
  response.cookies.set(
    PASSWORD_RECOVERY_COOKIE,
    '1',
    passwordRecoveryCookieOptions,
  )
  return response
}

export async function DELETE(request: NextRequest) {
  const originError = requireSameOrigin(request)
  if (originError) return originError

  const ipLimit = rateLimit('auth-recovery-session-delete-ip', getClientIp(request), {
    limit: 60,
    windowMs: 60_000,
  })
  if (ipLimit) return ipLimit

  const response = NextResponse.json({ recovery: false })
  response.cookies.set(PASSWORD_RECOVERY_COOKIE, '', {
    ...passwordRecoveryCookieOptions,
    maxAge: 0,
  })
  return response
}
