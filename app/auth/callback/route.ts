import { resolvePostAuthRedirect } from '@/lib/auth/post-auth-redirect'
import { createClient } from '@/lib/supabase/server'
import { NextRequest, NextResponse } from 'next/server'
import { createHash } from 'crypto'

function hashSessionToken(token: string) {
  return createHash('sha256').update(token).digest('hex')
}

export async function GET(request: NextRequest) {
  const { searchParams, origin } = request.nextUrl
  const code = searchParams.get('code')
  const next = searchParams.get('next')

  if (code) {
    const supabase = await createClient()
    const { error } = await supabase.auth.exchangeCodeForSession(code)
    if (!error) {
      const {
        data: { session },
      } = await supabase.auth.getSession()

      if (session?.access_token) {
        await supabase.rpc('activate_auth_session', {
          input_session_fingerprint: hashSessionToken(session.access_token),
          input_user_agent: request.headers.get('user-agent'),
          input_device_info: {
            source: 'auth_callback',
            secChUa: request.headers.get('sec-ch-ua'),
            secChUaPlatform: request.headers.get('sec-ch-ua-platform'),
          },
        })
      }

      const destination = await resolvePostAuthRedirect(next)
      return NextResponse.redirect(`${origin}${destination}`)
    }
  }

  return NextResponse.redirect(`${origin}/auth/error`)
}
