import { createHash, timingSafeEqual } from 'node:crypto'
import { NextResponse } from 'next/server'

type RateBucket = {
  count: number
  resetAt: number
}

const buckets =
  (globalThis as typeof globalThis & { __amotcxRateBuckets?: Map<string, RateBucket> })
    .__amotcxRateBuckets ?? new Map<string, RateBucket>()

;(globalThis as typeof globalThis & { __amotcxRateBuckets?: Map<string, RateBucket> })
  .__amotcxRateBuckets = buckets

const SAFE_CLIENT_ERRORS = [
  /^Already credited$/i,
  /^Could not verify transaction status\.$/i,
  /^Daily limit/i,
  /^Deposit verification failed\.$/i,
  /^Enter /i,
  /^Invalid /i,
  /^Insufficient funds/i,
  /^Insufficient balance/i,
  /^Daily limit exceeded/i,
  /^Minimum withdrawal/i,
  /^Minimum /i,
  /^No matching transfer to wallet was found\.$/i,
  /^No incoming [A-Z0-9]+ amount detected/i,
  /^No [A-Z0-9]+ amount was detected/i,
  /^Select /i,
  /^Transaction (?:was not found|is not successful|is pending|not found|not confirmed)/i,
  /^Transaction was not found on-chain\.$/i,
  /^Unsupported network$/i,
  /^Wrong (?:deposit address|token)$/i,
  /^Could not create wallet order/i,
  /^Invalid payout method/i,
  /^Invalid payment details/i,
  /^Rate (?:has changed|unavailable)/i,
]

export function jsonError(message: string, status = 400) {
  return NextResponse.json(
    { error: message },
    {
      status,
      headers: {
        'Cache-Control': 'no-store',
      },
    },
  )
}

export function safeErrorMessage(error: unknown, fallback: string) {
  let message = ''
  if (error instanceof Error) {
    message = error.message
  } else if (
    error &&
    typeof error === 'object' &&
    'message' in error &&
    typeof error.message === 'string'
  ) {
    message = error.message
  } else {
    message = String(error || '')
  }
  return SAFE_CLIENT_ERRORS.some((pattern) => pattern.test(message))
    ? message
    : fallback
}

export function requireSameOrigin(request: Request) {
  const origin = request.headers.get('origin')
  if (!origin) return null

  try {
    const requestOrigin = new URL(request.url).origin
    return origin === requestOrigin
      ? null
      : jsonError('Request origin is not allowed.', 403)
  } catch {
    return jsonError('Request origin is not allowed.', 403)
  }
}

export function getClientIp(request: Request) {
  return (
    request.headers.get('cf-connecting-ip') ||
    request.headers.get('x-real-ip') ||
    request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ||
    'unknown'
  )
}

export function rateLimit(
  scope: string,
  identifier: string,
  options: { limit: number; windowMs: number },
) {
  const now = Date.now()
  const key = `${scope}:${identifier}`
  const bucket = buckets.get(key)

  if (!bucket || bucket.resetAt <= now) {
    buckets.set(key, { count: 1, resetAt: now + options.windowMs })
    return null
  }

  bucket.count += 1
  if (bucket.count <= options.limit) return null

  const retryAfter = Math.max(1, Math.ceil((bucket.resetAt - now) / 1000))
  return NextResponse.json(
    { error: 'Too many requests. Please try again shortly.' },
    {
      status: 429,
      headers: {
        'Cache-Control': 'no-store',
        'Retry-After': String(retryAfter),
      },
    },
  )
}

export function hashForLog(value: unknown) {
  const raw = String(value ?? '')
  if (!raw) return null
  return createHash('sha256').update(raw).digest('hex').slice(0, 16)
}

export function safeDateString(value: string | null | undefined) {
  if (!value) return null
  const trimmed = value.trim()
  if (!/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) return null
  const parsed = new Date(`${trimmed}T00:00:00.000Z`)
  if (Number.isNaN(parsed.getTime())) return null
  return parsed.toISOString().slice(0, 10) === trimmed ? trimmed : null
}

export function timingSafeEquals(left: string, right: string) {
  const leftBuffer = Buffer.from(left)
  const rightBuffer = Buffer.from(right)
  return leftBuffer.length === rightBuffer.length && timingSafeEqual(leftBuffer, rightBuffer)
}

export function escapeHtml(value: unknown) {
  return String(value ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;')
}

export function cleanMessageValue(value: unknown, maxLength = 160) {
  return escapeHtml(String(value ?? '').trim().slice(0, maxLength))
}
