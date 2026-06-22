import { NextResponse } from 'next/server'
import {
  getDeveloperServiceClient,
  insertDeveloperAudit,
  isDeveloperContext,
  requireDeveloperWorkspace,
} from '@/lib/developers'
import { getClientIp, jsonError, rateLimit, requireSameOrigin } from '@/lib/security/api'

export async function POST(
  request: Request,
  contextParams: { params: Promise<{ id: string }> },
) {
  const originError = requireSameOrigin(request)
  if (originError) return originError

  const limit = rateLimit('developers-api-key-revoke', getClientIp(request), {
    limit: 30,
    windowMs: 60_000,
  })
  if (limit) return limit

  const context = await requireDeveloperWorkspace()
  if (!isDeveloperContext(context)) return context

  const { id } = await contextParams.params
  const developerDb = getDeveloperServiceClient()
  if (!developerDb) {
    return jsonError('Developer key management is temporarily unavailable.', 503)
  }
  const { data, error } = await developerDb
    .from('developer_api_keys')
    .update({ status: 'revoked', revoked_at: new Date().toISOString() })
    .eq('id', id)
    .eq('workspace_id', context.workspace.id)
    .select('id, workspace_id, environment, name, key_prefix, scopes, status, created_by, created_at, revoked_at, last_used_at, rotated_from')
    .single()

  if (error) return jsonError('Could not revoke API key.', 400)

  await insertDeveloperAudit(
    context.supabase,
    context.workspace.id,
    context.user.id,
    'api_key.revoked',
    { targetType: 'developer_api_key', targetId: id },
  )

  return NextResponse.json({ key: data })
}
