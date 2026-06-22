import { NextResponse } from 'next/server'
import {
  createDeveloperApiSecret,
  getDeveloperServiceClient,
  insertDeveloperAudit,
  isDeveloperContext,
  requireDeveloperWorkspace,
  sanitizeText,
} from '@/lib/developers'
import { getClientIp, jsonError, rateLimit, requireSameOrigin, safeErrorMessage } from '@/lib/security/api'

const DEFAULT_SCOPES = {
  sandbox: ['sandbox:read', 'sandbox:write'],
  production: ['production:read'],
} as const

export async function GET() {
  const context = await requireDeveloperWorkspace()
  if (!isDeveloperContext(context)) return context

  const { data, error } = await context.supabase
    .from('developer_api_keys')
    .select('id, workspace_id, environment, name, key_prefix, scopes, status, created_by, created_at, revoked_at, last_used_at, rotated_from')
    .eq('workspace_id', context.workspace.id)
    .order('created_at', { ascending: false })

  if (error) return jsonError('Could not load API keys.', 400)
  return NextResponse.json({ keys: data ?? [] })
}

export async function POST(request: Request) {
  const originError = requireSameOrigin(request)
  if (originError) return originError

  const limit = rateLimit('developers-api-key-create', getClientIp(request), {
    limit: 12,
    windowMs: 60_000,
  })
  if (limit) return limit

  const context = await requireDeveloperWorkspace()
  if (!isDeveloperContext(context)) return context

  try {
    const body = (await request.json().catch(() => ({}))) as {
      name?: string
      environment?: string
    }
    const environment = body.environment === 'production' ? 'production' : 'sandbox'
    const name = sanitizeText(body.name, 80) || `${environment === 'production' ? 'Production' : 'Sandbox'} key`

    if (
      environment === 'production' &&
      (!context.workspace.production_enabled ||
        context.workspace.approval_status !== 'approved')
    ) {
      return jsonError('Production API keys require approved developer access.', 403)
    }

    const generated = createDeveloperApiSecret(environment)
    const developerDb = getDeveloperServiceClient()
    if (!developerDb) {
      return jsonError('Developer key management is temporarily unavailable.', 503)
    }
    const { data, error } = await developerDb
      .from('developer_api_keys')
      .insert({
        workspace_id: context.workspace.id,
        environment,
        name,
        key_prefix: generated.prefix,
        key_hash: generated.hash,
        scopes: DEFAULT_SCOPES[environment],
        created_by: context.user.id,
      })
      .select('id, workspace_id, environment, name, key_prefix, scopes, status, created_by, created_at, revoked_at, last_used_at, rotated_from')
      .single()

    if (error) return jsonError(safeErrorMessage(error, 'Could not create API key.'), 400)

    await insertDeveloperAudit(
      context.supabase,
      context.workspace.id,
      context.user.id,
      'api_key.created',
      {
        targetType: 'developer_api_key',
        targetId: data.id,
        metadata: { environment },
      },
    )

    return NextResponse.json({ key: data, secret: generated.secret })
  } catch (error) {
    return jsonError(safeErrorMessage(error, 'Could not create API key.'), 400)
  }
}
