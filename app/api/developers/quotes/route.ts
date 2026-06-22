import {
  DEVELOPER_PAYOUT_METHODS,
  DEVELOPER_SANDBOX_RATE,
  developerApiError,
  isDeveloperApiKeyContext,
  isDeveloperApiUsageLimited,
  isSupportedDeveloperPair,
  recordExternalDeveloperUsage,
  requireDeveloperApiKey,
  sanitizeText,
} from '@/lib/developers'
import { getClientIp, rateLimit } from '@/lib/security/api'

const MAX_SANDBOX_AMOUNT = 1_000_000

export async function POST(request: Request) {
  const startedAt = Date.now()
  const ip = getClientIp(request)
  const authLimited = rateLimit('developers-auth', ip, {
    limit: 90,
    windowMs: 60_000,
  })
  if (authLimited) {
    const requestId = crypto.randomUUID()
    return developerApiError(
      'rate_limit_exceeded',
      'Too many authentication attempts. Try again shortly.',
      429,
      requestId,
      { 'Retry-After': '60' },
    )
  }

  const context = await requireDeveloperApiKey(request)
  if (!isDeveloperApiKeyContext(context)) return context

  const limited = rateLimit(
    'developers-quotes',
    `${context.apiKey.id}:${ip}`,
    { limit: 60, windowMs: 60_000 },
  )
  const globallyLimited = await isDeveloperApiUsageLimited(
    context,
    '/api/developers/quotes',
    60,
  )
  if (limited || globallyLimited) {
    await recordExternalDeveloperUsage(context, '/api/developers/quotes', 'POST', 429, startedAt)
    return developerApiError(
      'rate_limit_exceeded',
      'Too many requests. Try again shortly.',
      429,
      context.requestId,
      { 'Retry-After': '60' },
    )
  }

  const body = (await request.json().catch(() => null)) as Record<string, unknown> | null
  if (!body) {
    await recordExternalDeveloperUsage(context, '/api/developers/quotes', 'POST', 400, startedAt)
    return developerApiError('invalid_request', 'Send a valid JSON request body.', 400, context.requestId)
  }

  const asset = sanitizeText(body.asset, 12).toUpperCase()
  const network = sanitizeText(body.network, 16).toLowerCase()
  const payoutMethod = sanitizeText(body.payoutMethod, 16).toUpperCase()
  const amount = Number(body.amount)

  if (!isSupportedDeveloperPair(asset, network)) {
    await recordExternalDeveloperUsage(context, '/api/developers/quotes', 'POST', 400, startedAt)
    return developerApiError(
      'unsupported_asset_network',
      'Use USDT on TRC20, BEP20, ERC20 or Solana, or USDC on Base.',
      400,
      context.requestId,
    )
  }
  if (!(DEVELOPER_PAYOUT_METHODS as readonly string[]).includes(payoutMethod)) {
    await recordExternalDeveloperUsage(context, '/api/developers/quotes', 'POST', 400, startedAt)
    return developerApiError('invalid_payout_method', 'Payout method must be BANK or UPI.', 400, context.requestId)
  }
  if (!Number.isFinite(amount) || amount <= 0 || amount > MAX_SANDBOX_AMOUNT) {
    await recordExternalDeveloperUsage(context, '/api/developers/quotes', 'POST', 400, startedAt)
    return developerApiError(
      'invalid_amount',
      `Amount must be greater than 0 and no more than ${MAX_SANDBOX_AMOUNT}.`,
      400,
      context.requestId,
    )
  }

  const now = new Date()
  const expiresAt = new Date(now.getTime() + 5 * 60_000)
  const inrAmount = Number((amount * DEVELOPER_SANDBOX_RATE).toFixed(2))

  await recordExternalDeveloperUsage(context, '/api/developers/quotes', 'POST', 200, startedAt)

  return Response.json(
    {
      data: {
        id: `quote_sandbox_${crypto.randomUUID().replaceAll('-', '')}`,
        environment: 'sandbox',
        asset,
        network,
        cryptoAmount: amount,
        payoutMethod,
        rate: DEVELOPER_SANDBOX_RATE,
        ratePair: 'USD_INR',
        feeInr: 0,
        receiveAmountInr: inrAmount,
        receiveCurrency: 'INR',
        createdAt: now.toISOString(),
        expiresAt: expiresAt.toISOString(),
        binding: false,
        disclaimer: 'Sandbox quote only. No funds are reserved or moved.',
      },
      requestId: context.requestId,
    },
    {
      headers: {
        'Cache-Control': 'no-store',
        'X-Request-Id': context.requestId,
      },
    },
  )
}
