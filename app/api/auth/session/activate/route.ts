import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import {
  getClientIp,
  jsonError,
  rateLimit,
  requireSameOrigin,
  safeErrorMessage,
} from '@/lib/security/api'

const SESSION_FINGERPRINT_COOKIE = 'amotcx_session_fp'

type ActivateSessionBody = {
  sessionFingerprint?: string
  deviceInfo?: Record<string, unknown>
}

function normalizeFingerprint(value: unknown) {
  const fingerprint = typeof value === 'string' ? value.trim().toLowerCase() : ''
  return /^[a-f0-9]{64}$/.test(fingerprint) ? fingerprint : null
}

function normalizeDeviceInfo(value: unknown) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return {}
  const serialized = JSON.stringify(value)
  if (serialized.length > 2048) return {}
  return value as Record<string, unknown>
}

export async function POST(request: Request) {
  const originError = requireSameOrigin(request)
  if (originError) return originError

  const ipLimit = rateLimit('session-activate-ip', getClientIp(request), {
    limit: 30,
    windowMs: 60_000,
  })
  if (ipLimit) return ipLimit

  const supabase = await createClient()
  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser()

  if (userError || !user) {
    return jsonError('Unauthorized', 401)
  }

  const userLimit = rateLimit('session-activate-user', user.id, {
    limit: 10,
    windowMs: 60_000,
  })
  if (userLimit) return userLimit

  const body = (await request.json().catch(() => ({}))) as ActivateSessionBody
  const sessionFingerprint = normalizeFingerprint(body.sessionFingerprint)

  if (!sessionFingerprint) {
    return jsonError('Invalid session fingerprint.', 400)
  }

  const userAgent = request.headers.get('user-agent') ?? null
  const { error } = await supabase.rpc('activate_auth_session', {
    input_session_fingerprint: sessionFingerprint,
    input_user_agent: userAgent,
    input_device_info: normalizeDeviceInfo(body.deviceInfo),
  })

  if (error) {
    return jsonError(safeErrorMessage(error, 'Could not activate session.'), 400)
  }

  const response = NextResponse.json({ ok: true })
  response.cookies.set(SESSION_FINGERPRINT_COOKIE, sessionFingerprint, {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: 60 * 60 * 24 * 400,
  })

  return response
}
