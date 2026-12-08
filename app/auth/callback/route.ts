import { resolvePostAuthRedirect } from '@/lib/auth/post-auth-redirect'
import { createClient } from '@/lib/supabase/server'
import { createOptionalServiceClient } from '@/lib/supabase/admin'
import { after, NextRequest, NextResponse } from 'next/server'
import { createHash } from 'crypto'
import { sessionFingerprintSeed } from '@/lib/auth/session-fingerprint'
import {
  REFERRAL_COOKIE_NAME,
  normalizeReferralCode,
} from '@/lib/referrals/config'
import { attachReferralCodeForUser } from '@/lib/referrals/attach'
import { sendWelcomeEmail } from '@/lib/email/transactional'


function hashSessionToken(token: string) {
  return createHash('sha256').update(sessionFingerprintSeed(token)).digest('hex')
}

const SESSION_FINGERPRINT_COOKIE = 'amotcx_session_fp'
const SESSION_VALIDATED_COOKIE = 'amotcx_session_validated'

function oauthErrorRedirect(request: NextRequest, next: string | null) {
  const url = new URL('/login', request.nextUrl.origin)
  url.searchParams.set('oauth_error', '1')
  if (next?.startsWith('/') && !next.startsWith('//')) {
    url.searchParams.set('next', next)
  }
  return NextResponse.redirect(url)
}

function googleDisplayName(user: {
  email?: string | null
  user_metadata?: Record<string, unknown>
}) {
  const metadata = user.user_metadata ?? {}
  const candidate = [metadata.full_name, metadata.name].find(
    (value): value is string => typeof value === 'string' && value.trim().length > 0,
  )

  return (candidate?.trim() || '').slice(0, 120)
}

function clearReferralCookie(response: NextResponse, request: NextRequest) {
  const hostname = request.nextUrl.hostname
  response.cookies.set(REFERRAL_COOKIE_NAME, '', {
    path: '/',
    maxAge: 0,
    sameSite: 'lax',
    secure: request.nextUrl.protocol === 'https:',
    domain:
      hostname === 'amotcx.com' || hostname.endsWith('.amotcx.com')
        ? '.amotcx.com'
        : undefined,
  })
}

export async function GET(request: NextRequest) {
  const { searchParams, origin } = request.nextUrl
  const code = searchParams.get('code')
  const next = searchParams.get('next')

  if (!code || searchParams.has('error')) {
    return oauthErrorRedirect(request, next)
  }

  const supabase = await createClient()
  const { error } = await supabase.auth.exchangeCodeForSession(code)
  if (error) return oauthErrorRedirect(request, next)

  const {
    data: { session },
  } = await supabase.auth.getSession()
  if (!session?.access_token || !session.user) {
    return oauthErrorRedirect(request, next)
  }

  const sessionFingerprint = hashSessionToken(session.access_token)
  const { error: activationError } = await supabase.rpc('activate_auth_session', {
    input_session_fingerprint: sessionFingerprint,
    input_user_agent: request.headers.get('user-agent'),
    input_device_info: {
      source: 'auth_callback',
      secChUa: request.headers.get('sec-ch-ua'),
      secChUaPlatform: request.headers.get('sec-ch-ua-platform'),
    },
  })
  if (activationError) {
    await supabase.auth.signOut()
    return oauthErrorRedirect(request, next)
  }

  const displayName = googleDisplayName(session.user)
  if (displayName) {
    const { data: profile } = await supabase
      .from('profiles')
      .select('display_name, full_name')
      .eq('id', session.user.id)
      .maybeSingle()

    const emailFallback = session.user.email?.split('@')[0]?.trim() ?? ''
    const storedFullName = profile?.full_name?.trim() ?? ''
    if (
      !profile?.display_name?.trim() &&
      (!storedFullName || storedFullName === emailFallback)
    ) {
      await supabase
        .from('profiles')
        .update({ full_name: displayName })
        .eq('id', session.user.id)
    }
  }

  // Send welcome email if this is a new signup (created within the last 60 seconds)
  const isNewUser = new Date(session.user.created_at).getTime() > Date.now() - 60_000
  if (isNewUser && session.user.email) {
    const finalName = displayName || session.user.email.split('@')[0]
    after(() => {
      return sendWelcomeEmail({ email: session.user.email, name: finalName }).catch((err) => {
        console.error('[auth:callback] welcome email failed', err)
      })
    })
  }

  const referralCode =
    normalizeReferralCode(searchParams.get('ref')) ||
    normalizeReferralCode(request.cookies.get(REFERRAL_COOKIE_NAME)?.value)
  let referralProcessed = false
  if (referralCode) {
    const service = createOptionalServiceClient()
    if (service) {
      try {
        referralProcessed = await attachReferralCodeForUser(
          service,
          session.user.id,
          referralCode,
        )
      } catch (error) {
        console.error('[auth:callback] referral attach failed', {
          error: error instanceof Error ? error.message : String(error),
        })
      }
    }
  }

  const destination = await resolvePostAuthRedirect(next)
  const response = NextResponse.redirect(`${origin}${destination}`)
  const secure = request.nextUrl.protocol === 'https:'
  response.cookies.set('amotcx_show_welcome', '1', {
    path: '/',
    maxAge: 10,
    sameSite: 'lax',
    secure,
  })
  response.cookies.set(SESSION_FINGERPRINT_COOKIE, sessionFingerprint, {
    httpOnly: true,
    sameSite: 'lax',
    secure,
    path: '/',
    maxAge: 60 * 60 * 24 * 400,
  })
  response.cookies.set(SESSION_VALIDATED_COOKIE, sessionFingerprint, {
    httpOnly: true,
    sameSite: 'lax',
    secure,
    path: '/',
    maxAge: 45,
  })
  if (referralProcessed) clearReferralCookie(response, request)
  return response
}
