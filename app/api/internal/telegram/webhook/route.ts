import { NextResponse, type NextRequest } from 'next/server'
import { handleTelegramUpdate, type TelegramUpdate } from '@/lib/telegram/router'
import { getClientIp, rateLimit } from '@/lib/security/api'

export const runtime = 'nodejs'

export async function POST(request: NextRequest) {
  const ipLimit = rateLimit('telegram-webhook-ip', getClientIp(request), {
    limit: 120,
    windowMs: 60_000,
  })
  if (ipLimit) return ipLimit

  const expectedSecret = process.env.TELEGRAM_WEBHOOK_SECRET
  const actualSecret = request.headers.get('x-telegram-bot-api-secret-token')

  if (!expectedSecret && process.env.NODE_ENV === 'production') {
    console.error('[telegram] TELEGRAM_WEBHOOK_SECRET is required in production')
    return NextResponse.json({ ok: true })
  }

  if (expectedSecret && actualSecret !== expectedSecret) {
    return NextResponse.json({ ok: true })
  }

  const update = (await request.json().catch(() => null)) as TelegramUpdate | null
  if (!update) {
    return NextResponse.json({ ok: true })
  }

  await handleTelegramUpdate(update).catch((error) => {
    console.error('[telegram] webhook failed', error)
  })

  return NextResponse.json({ ok: true })
}

export async function GET() {
  return NextResponse.json({ ok: false }, { status: 404 })
}
