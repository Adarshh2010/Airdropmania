import type { EmailOtpType } from '@supabase/supabase-js'
import { NextRequest, NextResponse } from 'next/server'
import {
  PASSWORD_RECOVERY_COOKIE,
  passwordRecoveryCookieOptions,
} from '@/lib/auth/recovery-session'
import { createClient } from '@/lib/supabase/server'

const RECOVERY_ERROR_PATH =
  '/update-password?error=access_denied&error_code=otp_expired'

function recoveryRedirect(request: NextRequest, path: string) {
  const url = request.nextUrl.clone()
  url.pathname = path.split('?')[0]
  url.search = path.includes('?') ? `?${path.split('?')[1]}` : ''
  return NextResponse.redirect(url)
}

export async function GET(request: NextRequest) {
  const tokenHash = request.nextUrl.searchParams.get('token_hash')
  const type = request.nextUrl.searchParams.get('type')

  if (!tokenHash || type !== 'recovery') {
    return recoveryRedirect(request, RECOVERY_ERROR_PATH)
  }

  const supabase = await createClient()
  const { error } = await supabase.auth.verifyOtp({
    token_hash: tokenHash,
    type: type as EmailOtpType,
  })

  if (error) {
    console.info('[AMOTCX password recovery] server verifyOtp failed', {
      type,
      error: error.message,
    })
    return recoveryRedirect(request, RECOVERY_ERROR_PATH)
  }

  const response = recoveryRedirect(request, '/update-password?recovery=1')
  response.cookies.set(
    PASSWORD_RECOVERY_COOKIE,
    '1',
    passwordRecoveryCookieOptions,
  )
  return response
}
