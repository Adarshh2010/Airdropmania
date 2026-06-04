import { NextResponse, type NextRequest } from 'next/server'
import { sendTelegramAdminMessage } from '@/lib/telegram'
import { createClient } from '@/lib/supabase/server'
import {
  cleanMessageValue,
  getClientIp,
  jsonError,
  rateLimit,
  requireSameOrigin,
} from '@/lib/security/api'

const allowedTypes = new Set([
  'new_order',
  'payment_submitted',
  'kyc_submitted',
  'kyc_reviewed',
  'completed_transaction',
])

function line(label: string, value: unknown) {
  if (value === undefined || value === null || value === '') return ''
  return `\n${cleanMessageValue(label, 40)}: ${cleanMessageValue(value)}`
}

export async function POST(request: NextRequest) {
  const originError = requireSameOrigin(request)
  if (originError) return originError

  const ipLimit = rateLimit('telegram-notification-ip', getClientIp(request), {
    limit: 40,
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

  const userLimit = rateLimit('telegram-notification-user', user.id, {
    limit: 12,
    windowMs: 60_000,
  })
  if (userLimit) return userLimit

  const body = (await request.json().catch(() => null)) as
    | {
        type?: string
        orderId?: string
        amount?: string
        inr?: string
        network?: string
        txHash?: string
        status?: string
      }
    | null

  if (!body?.type || !allowedTypes.has(body.type)) {
    return jsonError('Invalid notification type.', 400)
  }

  const title =
    body.type === 'new_order' || body.type === 'payment_submitted'
      ? 'Airdrop Mania order update'
      : body.type === 'kyc_submitted'
        ? 'Airdrop Mania KYC submitted'
        : body.type === 'completed_transaction'
          ? 'Airdrop Mania completed transaction'
          : 'Airdrop Mania KYC update'

  await sendTelegramAdminMessage(
    `<b>${title}</b>` +
      line('User', user.email ?? user.id) +
      line('Order', body.orderId) +
      line('Amount', body.amount) +
      line('INR', body.inr) +
      line('Network', body.network) +
      line('Status', body.status) +
      line('TX', body.txHash),
  )

  return NextResponse.json({ ok: true })
}
