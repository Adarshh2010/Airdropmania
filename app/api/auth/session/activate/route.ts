import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'

const SESSION_FINGERPRINT_COOKIE = 'amotcx_session_fp'

type ActivateSessionBody = {
  sessionFingerprint?: string
  deviceInfo?: Record<string, unknown>
}

function normalizeFingerprint(value: unknown) {
  const fingerprint = typeof value === 'string' ? value.trim().toLowerCase() : ''
  return /^[a-f0-9]{64}$/.test(fingerprint) ? fingerprint : null
}

export async function POST(request: Request) {
  const supabase = await createClient()
  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser()

  if (userError || !user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  const body = (await request.json().catch(() => ({}))) as ActivateSessionBody
  const sessionFingerprint = normalizeFingerprint(body.sessionFingerprint)

  if (!sessionFingerprint) {
    return NextResponse.json({ error: 'Invalid session fingerprint.' }, { status: 400 })
  }

  const userAgent = request.headers.get('user-agent') ?? null
  const { error } = await supabase.rpc('activate_auth_session', {
    input_session_fingerprint: sessionFingerprint,
    input_user_agent: userAgent,
    input_device_info: body.deviceInfo ?? {},
  })

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 400 })
  }

  const response = NextResponse.json({ ok: true })
  response.cookies.set(SESSION_FINGERPRINT_COOKIE, sessionFingerprint, {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: 60 * 60 * 24 * 30,
  })

  return response
}
