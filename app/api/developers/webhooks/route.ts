import { NextResponse } from 'next/server'
import {
  DEVELOPER_EVENT_TYPES,
  createDeveloperWebhookSecret,
  getDeveloperServiceClient,
  insertDeveloperAudit,
  isDeveloperContext,
  requireDeveloperWorkspace,
  sanitizeText,
  sanitizeUrl,
} from '@/lib/developers'
import { getClientIp, jsonError, rateLimit, requireSameOrigin, safeErrorMessage } from '@/lib/security/api'

function cleanEventTypes(value: unknown) {
  const allowed = new Set<string>(DEVELOPER_EVENT_TYPES)
  const requested = Array.isArray(value) ? value : []
  const filtered = requested
    .map((item) => String(item))
    .filter((item) => allowed.has(item))
  return filtered.length ? filtered : [...DEVELOPER_EVENT_TYPES]
}

export async function GET() {
  const context = await requireDeveloperWorkspace()
  if (!isDeveloperContext(context)) return context

  const { data, error } = await context.supabase
    .from('developer_webhook_endpoints')
    .select('id, workspace_id, environment, url, description, event_types, secret_prefix, status, created_by, created_at, updated_at')
    .eq('workspace_id', context.workspace.id)
    .order('created_at', { ascending: false })

  if (error) return jsonError('Could not load webhook endpoints.', 400)
  return NextResponse.json({ webhooks: data ?? [] })
}

export async function POST(request: Request) {
  const originError = requireSameOrigin(request)
  if (originError) return originError

  const limit = rateLimit('developers-webhook-create', getClientIp(request), {
    limit: 20,
    windowMs: 60_000,
  })
  if (limit) return limit

  const context = await requireDeveloperWorkspace()
  if (!isDeveloperContext(context)) return context

  try {
    const body = (await request.json().catch(() => ({}))) as {
      url?: string
      description?: string
      environment?: string
      eventTypes?: string[]
    }
    const environment = body.environment === 'production' ? 'production' : 'sandbox'
    const url = sanitizeUrl(body.url)
    if (!url) return jsonError('Enter a valid webhook URL.', 400)
    if (environment === 'production' && !url.startsWith('https://')) {
      return jsonError('Production webhook URLs must use HTTPS.', 400)
    }

    const generated = createDeveloperWebhookSecret(environment)
    const developerDb = getDeveloperServiceClient()
    if (!developerDb) {
      return jsonError('Developer webhook management is temporarily unavailable.', 503)
    }
    const { data, error } = await developerDb
      .from('developer_webhook_endpoints')
      .insert({
        workspace_id: context.workspace.id,
        environment,
        url,
        description: sanitizeText(body.description, 120) || null,
        event_types: cleanEventTypes(body.eventTypes),
        secret_prefix: generated.prefix,
        secret_hash: generated.hash,
        created_by: context.user.id,
      })
      .select('id, workspace_id, environment, url, description, event_types, secret_prefix, status, created_by, created_at, updated_at')
      .single()

    if (error) return jsonError(safeErrorMessage(error, 'Could not save webhook endpoint.'), 400)

    await insertDeveloperAudit(
      context.supabase,
      context.workspace.id,
      context.user.id,
      'webhook.created',
      {
        targetType: 'developer_webhook_endpoint',
        targetId: data.id,
        metadata: { environment },
      },
    )

    return NextResponse.json({ webhook: data, secret: generated.secret })
  } catch (error) {
    return jsonError(safeErrorMessage(error, 'Could not save webhook endpoint.'), 400)
  }
}
