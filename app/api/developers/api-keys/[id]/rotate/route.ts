import { NextResponse } from 'next/server'
import {
  createDeveloperApiSecret,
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

  const limit = rateLimit('developers-api-key-rotate', getClientIp(request), {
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
      return jsonError('Developer key management is temporarily unavailable.', 503)
    }
    const { data: current, error: currentError } = await developerDb
      .from('developer_api_keys')
      .select('id, environment, name, scopes, status')
      .eq('id', id)
      .eq('workspace_id', context.workspace.id)
      .single()

    if (currentError || !current) return jsonError('API key not found.', 404)
    if (current.status !== 'active') {
      return jsonError('Revoked API keys cannot be rotated. Generate a new key instead.', 409)
    }

    const environment = current.environment as 'sandbox' | 'production'
    if (
      environment === 'production' &&
      (!context.workspace.production_enabled ||
        context.workspace.approval_status !== 'approved')
    ) {
      return jsonError('Production API keys require approved developer access.', 403)
    }

    const generated = createDeveloperApiSecret(environment)

    const { data, error } = await developerDb
      .from('developer_api_keys')
      .insert({
        workspace_id: context.workspace.id,
        environment,
        name: `${current.name} (rotated)`,
        key_prefix: generated.prefix,
        key_hash: generated.hash,
        scopes: current.scopes,
        created_by: context.user.id,
        rotated_from: id,
      })
      .select('id, workspace_id, environment, name, key_prefix, scopes, status, created_by, created_at, revoked_at, last_used_at, rotated_from')
      .single()

    if (error) return jsonError(safeErrorMessage(error, 'Could not rotate API key.'), 400)

    const { error: revokeError } = await developerDb
      .from('developer_api_keys')
      .update({ status: 'revoked', revoked_at: new Date().toISOString() })
      .eq('id', id)
      .eq('workspace_id', context.workspace.id)

    if (revokeError) {
      await developerDb
        .from('developer_api_keys')
        .update({ status: 'revoked', revoked_at: new Date().toISOString() })
        .eq('id', data.id)
        .eq('workspace_id', context.workspace.id)
      return jsonError('Could not rotate API key without preserving key continuity.', 409)
    }

    await insertDeveloperAudit(
      context.supabase,
      context.workspace.id,
      context.user.id,
      'api_key.rotated',
      {
        targetType: 'developer_api_key',
        targetId: data.id,
        metadata: { rotatedFrom: id, environment },
      },
    )

    return NextResponse.json({ key: data, secret: generated.secret })
  } catch (error) {
    return jsonError(safeErrorMessage(error, 'Could not rotate API key.'), 400)
  }
}
