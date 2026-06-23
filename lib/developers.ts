import { createHash, randomBytes } from 'node:crypto'
import type { SupabaseClient, User } from '@supabase/supabase-js'
import { createClient } from '@/lib/supabase/server'
import { createOptionalServiceClient } from '@/lib/supabase/admin'
import { jsonError } from '@/lib/security/api'

export type DeveloperWorkspace = {
  id: string
  owner_id: string
  name: string
  slug: string
  website_url: string | null
  support_email: string | null
  approval_status: 'sandbox' | 'pending' | 'approved' | 'rejected'
  production_enabled: boolean
  rejection_reason: string | null
  created_at: string
  updated_at: string
  approved_at: string | null
  approved_by: string | null
}

export type DeveloperApiKey = {
  id: string
  workspace_id: string
  environment: 'sandbox' | 'production'
  name: string
  key_prefix: string
  scopes: string[]
  status: 'active' | 'revoked'
  created_by: string
  created_at: string
  revoked_at: string | null
  last_used_at: string | null
  rotated_from: string | null
}

export type DeveloperWebhookEndpoint = {
  id: string
  workspace_id: string
  environment: 'sandbox' | 'production'
  url: string
  description: string | null
  event_types: string[]
  secret_prefix: string
  status: 'active' | 'disabled'
  created_by: string
  created_at: string
  updated_at: string
}

export type DeveloperSandboxRun = {
  id: string
  workspace_id: string
  created_by: string
  asset: string
  network: string
  payout_method: string
  amount: number
  inr_amount: number
  rate: number
  status: 'created' | 'deposit_detected' | 'processing' | 'completed' | 'failed' | 'pending'
  metadata: Record<string, unknown>
  created_at: string
  updated_at: string
  completed_at: string | null
}

export type DeveloperAuthContext = {
  supabase: SupabaseClient
  user: User
  workspace: DeveloperWorkspace
}

export type DeveloperApiKeyContext = {
  supabase: SupabaseClient
  workspace: DeveloperWorkspace
  apiKey: DeveloperApiKey
  requestId: string
}

type JsonRecord = Record<string, unknown>

const KEY_PREFIX = {
  sandbox: 'amx_sandbox_sk',
  production: 'amx_live_sk',
} as const

export const DEVELOPER_EVENT_TYPES = [
  'sandbox.created',
  'sandbox.deposit_detected',
  'sandbox.processing',
  'sandbox.completed',
  'sandbox.failed',
] as const

export const DEVELOPER_SANDBOX_RATE = 98.7

export const DEVELOPER_ASSET_NETWORKS = {
  USDT: ['trc20', 'bep20', 'erc20', 'sol'],
  USDC: ['base'],
} as const

export const DEVELOPER_PAYOUT_METHODS = ['BANK', 'UPI'] as const

export function getDeveloperApiBaseUrl() {
  return process.env.NEXT_PUBLIC_DEVELOPER_API_BASE_URL || 'https://app.amotcx.com/api/developers'
}

export function getDeveloperServiceClient() {
  return createOptionalServiceClient()
}

function requiredSecret(name: string) {
  const value = process.env[name]
  if (!value || value.trim().length < 24) {
    throw new Error(`${name} must be configured with at least 24 characters.`)
  }
  return value
}

export function hashDeveloperSecret(secret: string, envName: string) {
  const pepper = requiredSecret(envName)
  return createHash('sha256').update(`${pepper}:${secret}`).digest('hex')
}

function bearerToken(request: Request) {
  const header = request.headers.get('authorization') ?? ''
  return header.match(/^Bearer\s+(.+)$/i)?.[1]?.trim() ?? ''
}

export async function requireDeveloperApiKey(
  request: Request,
): Promise<DeveloperApiKeyContext | Response> {
  const requestId = crypto.randomUUID()
  const secret = bearerToken(request)
  if (!secret || !secret.startsWith('amx_sandbox_sk_')) {
    return developerApiError('authentication_error', 'A valid sandbox API key is required.', 401, requestId)
  }

  let hash: string
  try {
    hash = hashDeveloperSecret(secret, 'DEVELOPER_API_KEY_PEPPER')
  } catch {
    return developerApiError('configuration_error', 'Developer API authentication is unavailable.', 503, requestId)
  }

  const supabase = createOptionalServiceClient()
  if (!supabase) {
    return developerApiError('configuration_error', 'Developer API authentication is unavailable.', 503, requestId)
  }

  const { data: key } = await supabase
    .from('developer_api_keys')
    .select('id, workspace_id, environment, name, key_prefix, scopes, status, created_by, created_at, revoked_at, last_used_at, rotated_from')
    .eq('key_hash', hash)
    .eq('status', 'active')
    .eq('environment', 'sandbox')
    .maybeSingle()

  if (!key) {
    return developerApiError('authentication_error', 'The sandbox API key is invalid or revoked.', 401, requestId)
  }

  const { data: workspace } = await supabase
    .from('developer_workspaces')
    .select('*')
    .eq('id', key.workspace_id)
    .maybeSingle()

  if (!workspace) {
    return developerApiError('authentication_error', 'The API key workspace is unavailable.', 401, requestId)
  }

  await supabase
    .from('developer_api_keys')
    .update({ last_used_at: new Date().toISOString() })
    .eq('id', key.id)

  return {
    supabase,
    workspace: workspace as DeveloperWorkspace,
    apiKey: key as DeveloperApiKey,
    requestId,
  }
}

export function isDeveloperApiKeyContext(
  value: DeveloperApiKeyContext | Response,
): value is DeveloperApiKeyContext {
  return !(value instanceof Response)
}

export function developerApiError(
  code: string,
  message: string,
  status: number,
  requestId: string,
  headers: Record<string, string> = {},
) {
  return Response.json(
    { error: { code, message }, requestId },
    {
      status,
      headers: {
        'Cache-Control': 'no-store',
        'X-Request-Id': requestId,
        ...headers,
      },
    },
  )
}

export async function isDeveloperApiUsageLimited(
  context: DeveloperApiKeyContext,
  route: string,
  limit: number,
  windowMs = 60_000,
) {
  const since = new Date(Date.now() - windowMs).toISOString()
  const { count, error } = await context.supabase
    .from('developer_api_usage_events')
    .select('id', { count: 'exact', head: true })
    .eq('api_key_id', context.apiKey.id)
    .eq('route', route)
    .gte('created_at', since)

  // Fail closed only when the known count exceeds the sandbox contract.
  // A telemetry outage must not turn the Rates or Quotes API into an outage.
  return !error && (count ?? 0) >= limit
}

export async function recordExternalDeveloperUsage(
  context: DeveloperApiKeyContext,
  route: string,
  method: string,
  statusCode: number,
  startedAt: number,
) {
  await context.supabase.from('developer_api_usage_events').insert({
    workspace_id: context.workspace.id,
    api_key_id: context.apiKey.id,
    environment: 'sandbox',
    route,
    method,
    status_code: statusCode,
    latency_ms: Math.max(0, Date.now() - startedAt),
  })
}

export function isSupportedDeveloperPair(asset: string, network: string) {
  const networks = DEVELOPER_ASSET_NETWORKS[
    asset as keyof typeof DEVELOPER_ASSET_NETWORKS
  ] as readonly string[] | undefined
  return Boolean(networks?.includes(network))
}

export function createDeveloperApiSecret(environment: 'sandbox' | 'production') {
  const token = randomBytes(24).toString('base64url')
  const short = randomBytes(4).toString('hex')
  const secret = `${KEY_PREFIX[environment]}_${short}_${token}`
  return {
    secret,
    prefix: secret.slice(0, 22),
    hash: hashDeveloperSecret(secret, 'DEVELOPER_API_KEY_PEPPER'),
  }
}

export function createDeveloperWebhookSecret(environment: 'sandbox' | 'production') {
  const token = randomBytes(24).toString('base64url')
  const short = randomBytes(4).toString('hex')
  const secret = `whsec_${environment}_${short}_${token}`
  return {
    secret,
    prefix: secret.slice(0, 20),
    hash: hashDeveloperSecret(secret, 'DEVELOPER_WEBHOOK_SECRET_PEPPER'),
  }
}

export function sanitizeText(value: unknown, maxLength = 120) {
  return String(value ?? '').trim().slice(0, maxLength)
}

export function sanitizeUrl(value: unknown) {
  const raw = sanitizeText(value, 320)
  if (!raw) return ''
  try {
    const url = new URL(raw)
    if (!['https:', 'http:'].includes(url.protocol)) return ''
    return url.toString()
  } catch {
    return ''
  }
}

export async function requireDeveloperWorkspace(): Promise<
  DeveloperAuthContext | Response
> {
  const supabase = await createClient()
  const {
    data: { user },
    error,
  } = await supabase.auth.getUser()

  if (error || !user) return jsonError('Unauthorized', 401)

  const { data, error: workspaceError } = await supabase.rpc(
    'ensure_developer_workspace',
  )

  if (workspaceError || !data) {
    return jsonError('Could not initialize developer workspace.', 500)
  }

  return {
    supabase,
    user,
    workspace: data as DeveloperWorkspace,
  }
}

export function isDeveloperContext(
  value: DeveloperAuthContext | Response,
): value is DeveloperAuthContext {
  return !(value instanceof Response)
}

export async function insertDeveloperAudit(
  supabase: SupabaseClient,
  workspaceId: string,
  actorId: string,
  action: string,
  options: {
    targetType?: string
    targetId?: string
    metadata?: JsonRecord
  } = {},
) {
  const db = getDeveloperServiceClient() ?? supabase
  await db.from('developer_audit_logs').insert({
    workspace_id: workspaceId,
    actor_id: actorId,
    action,
    target_type: options.targetType ?? null,
    target_id: options.targetId ?? null,
    metadata: options.metadata ?? {},
  })
}

export async function recordDeveloperUsage(
  supabase: SupabaseClient,
  workspaceId: string,
  route: string,
  method: string,
  statusCode: number,
) {
  const db = getDeveloperServiceClient() ?? supabase
  await db.from('developer_api_usage_events').insert({
    workspace_id: workspaceId,
    environment: 'sandbox',
    route,
    method,
    status_code: statusCode,
    latency_ms: null,
  })
}

export async function insertDeveloperSandboxEvent(
  supabase: SupabaseClient,
  workspaceId: string,
  sandboxRunId: string,
  eventType: string,
  payload: JsonRecord,
) {
  const db = getDeveloperServiceClient() ?? supabase
  await db.from('developer_sandbox_events').insert({
    workspace_id: workspaceId,
    sandbox_run_id: sandboxRunId,
    event_type: eventType,
    payload,
  })
}

export function nextSandboxStatus(status: DeveloperSandboxRun['status']) {
  if (status === 'created') return 'deposit_detected'
  if (status === 'deposit_detected') return 'processing'
  if (status === 'processing' || status === 'pending') return 'completed'
  return status
}
