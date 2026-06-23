import { NextResponse } from 'next/server'
import {
  createDeveloperWebhookSecret,
  getDeveloperServiceClient,
  insertDeveloperAudit,
  isDeveloperContext,
  requireDeveloperWorkspace,
} from '@/lib/developers'
import { getClientIp, jsonError, rateLimit, requireSameOrigin, safeErrorMessage } from '@/lib/security/api'

export async function POST(
  request: Request,
  contextParams: { params: Promise<{ id: string }> },
) {
  const originError = requireSameOrigin(request)
  if (originError) return originError

  const limit = rateLimit('developers-webhook-rotate', getClientIp(request), {
    limit: 12,
    windowMs: 60_000,
  })
  if (limit) return limit

  const context = await requireDeveloperWorkspace()
  if (!isDeveloperContext(context)) return context

  try {
    const { id } = await contextParams.params
    const developerDb = getDeveloperServiceClient()
    if (!developerDb) {
      return jsonError('Developer webhook management is temporarily unavailable.', 503)
    }
    const { data: current, error: currentError } = await developerDb
      .from('developer_webhook_endpoints')
      .select('id, environment')
      .eq('id', id)
      .eq('workspace_id', context.workspace.id)
      .single()

    if (currentError || !current) return jsonError('Webhook endpoint not found.', 404)

    const environment = current.environment as 'sandbox' | 'production'
    const generated = createDeveloperWebhookSecret(environment)

    const { data, error } = await developerDb
      .from('developer_webhook_endpoints')
      .update({
        secret_prefix: generated.prefix,
        secret_hash: generated.hash,
      })
      .eq('id', id)
      .eq('workspace_id', context.workspace.id)
      .select('id, workspace_id, environment, url, description, event_types, secret_prefix, status, created_by, created_at, updated_at')
      .single()

    if (error) return jsonError(safeErrorMessage(error, 'Could not rotate webhook secret.'), 400)

    await insertDeveloperAudit(
      context.supabase,
      context.workspace.id,
      context.user.id,
      'webhook.secret_rotated',
      { targetType: 'developer_webhook_endpoint', targetId: id },
    )

    return NextResponse.json({ webhook: data, secret: generated.secret })
  } catch (error) {
    return jsonError(safeErrorMessage(error, 'Could not rotate webhook secret.'), 400)
  }
}
