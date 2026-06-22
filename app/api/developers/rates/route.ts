import {
  DEVELOPER_ASSET_NETWORKS,
  DEVELOPER_SANDBOX_RATE,
  developerApiError,
  isDeveloperApiKeyContext,
  isDeveloperApiUsageLimited,
  recordExternalDeveloperUsage,
  requireDeveloperApiKey,
} from '@/lib/developers'
import { getClientIp, rateLimit } from '@/lib/security/api'

export async function GET(request: Request) {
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
    'developers-rates',
    `${context.apiKey.id}:${ip}`,
    { limit: 120, windowMs: 60_000 },
  )
  const globallyLimited = await isDeveloperApiUsageLimited(
    context,
    '/api/developers/rates',
    120,
  )
  if (limited || globallyLimited) {
    await recordExternalDeveloperUsage(context, '/api/developers/rates', 'GET', 429, startedAt)
    return developerApiError(
      'rate_limit_exceeded',
      'Too many requests. Try again shortly.',
      429,
      context.requestId,
      { 'Retry-After': '60' },
    )
  }

  await recordExternalDeveloperUsage(context, '/api/developers/rates', 'GET', 200, startedAt)

  return Response.json(
    {
      data: {
        environment: 'sandbox',
        baseCurrency: 'USD',
        quoteCurrency: 'INR',
        rate: DEVELOPER_SANDBOX_RATE,
        ratePair: 'USD_INR',
        source: 'sandbox_fixed',
        supportedAssets: Object.entries(DEVELOPER_ASSET_NETWORKS).map(
          ([asset, networks]) => ({ asset, networks }),
        ),
        generatedAt: new Date().toISOString(),
        disclaimer: 'Sandbox rate for integration testing. It is not a live settlement quote.',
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
