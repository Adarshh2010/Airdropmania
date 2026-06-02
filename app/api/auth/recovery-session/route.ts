import { cookies } from 'next/headers'
import { NextResponse } from 'next/server'
import {
  PASSWORD_RECOVERY_COOKIE,
  passwordRecoveryCookieOptions,
} from '@/lib/auth/recovery-session'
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

export async function POST() {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user) {
    return NextResponse.json({ recovery: false }, { status: 401 })
  }

  const response = NextResponse.json({ recovery: true })
  response.cookies.set(
    PASSWORD_RECOVERY_COOKIE,
    '1',
    passwordRecoveryCookieOptions,
  )
  return response
}

export async function DELETE() {
  const response = NextResponse.json({ recovery: false })
  response.cookies.set(PASSWORD_RECOVERY_COOKIE, '', {
    ...passwordRecoveryCookieOptions,
    maxAge: 0,
  })
  return response
}
